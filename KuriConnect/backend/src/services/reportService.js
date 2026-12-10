import PDFDocument from 'pdfkit';
import { BRAND_THEME, ERROR_CODES, ROLES } from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import { DrawSession, Scheme } from '../models/index.js';
import { decimalToString } from '../utils/decimal.js';
import { assertPdfReportFeatureAllowed } from './planService.js';

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  // Mitigate CSV formula injection in spreadsheet tools
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function buildCsv(headers, rows) {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return `${lines.join('\n')}\n`;
}

async function loadAuthorizedDrawSession(actorUser, drawSessionId) {
  const session = await DrawSession.findOne({ drawSessionId })
    .populate('schemeId', 'schemeCode title mode jurisdiction totalValue commissionPercent')
    .populate('hostId', 'fullName email hostProfile');

  if (!session) {
    throw new AppError('Draw session not found', 404, ERROR_CODES.NOT_FOUND);
  }
  if (
    actorUser.role !== ROLES.SUPER_ADMIN &&
    session.hostId._id.toString() !== actorUser._id.toString()
  ) {
    throw new AppError('Access denied for this draw report', 403, ERROR_CODES.FORBIDDEN);
  }
  return session;
}

/**
 * Generates an official Green & White PDF Draw Certificate buffer for a DrawSession.
 */
export async function generateDrawPdfReport(actorUser, drawSessionId) {
  if (actorUser.role === ROLES.CHITTY_HOST) {
    await assertPdfReportFeatureAllowed(actorUser._id);
  }
  const session = await loadAuthorizedDrawSession(actorUser, drawSessionId);
  const scheme = session.schemeId;
  const host = session.hostId;
  const prizeAmount = decimalToString(session.winner?.prizeAmount) || '0.00';

  const pdfBuffer = await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Green Header Banner
    doc.rect(0, 0, doc.page.width, 96).fill(BRAND_THEME.primaryGreen);
    doc
      .fillColor('#FFFFFF')
      .fontSize(20)
      .font('Helvetica-Bold')
      .text('KuriConnect — Official Lucky Draw Certificate', 40, 28);
    doc
      .fillColor(BRAND_THEME.lightGreen)
      .fontSize(10)
      .font('Helvetica')
      .text(
        `Server-Verified CSPRNG Draw Report · Session ${session.drawSessionId}`,
        40,
        58
      );

    let y = 118;

    // Winner Highlight Card
    doc
      .roundedRect(40, y, doc.page.width - 80, 92, 10)
      .fillAndStroke(BRAND_THEME.lightGreen, BRAND_THEME.secondaryGreen);

    doc
      .fillColor(BRAND_THEME.primaryGreen)
      .fontSize(10)
      .font('Helvetica-Bold')
      .text(`WINNER · CYCLE #${session.cycleNumber} (${session.status})`, 56, y + 14);

    doc
      .fillColor(BRAND_THEME.primaryText)
      .fontSize(18)
      .font('Helvetica-Bold')
      .text(
        `${session.winner.fullName} (${session.winner.memberNumber})`,
        56,
        y + 32
      );

    doc
      .fillColor(BRAND_THEME.secondaryGreen)
      .fontSize(13)
      .font('Helvetica-Bold')
      .text(`Prize Payout: INR ${prizeAmount}`, 56, y + 60);

    y += 112;

    // Scheme & Audit Metadata
    doc
      .fillColor(BRAND_THEME.primaryText)
      .fontSize(12)
      .font('Helvetica-Bold')
      .text('Scheme & Cryptographic Audit Details', 40, y);
    y += 20;

    const metaRows = [
      ['Scheme', `${scheme?.title || '—'} (${scheme?.schemeCode || '—'})`],
      ['Jurisdiction & Mode', `${scheme?.jurisdiction || '—'} · ${scheme?.mode || 'DRAW'}`],
      ['Chitty Host', `${host?.fullName || '—'} (${host?.hostProfile?.businessName || '—'})`],
      ['Draw Session ID', session.drawSessionId],
      ['Initialized At (UTC)', new Date(session.initializedAt).toISOString()],
      ['Finalized At (UTC)', new Date(session.finalizedAt).toISOString()],
      ['Server Seed Hash', session.serverSeedHash],
      ['Verification Hash', session.verificationHash],
    ];

    doc.fontSize(9.5);
    for (const [label, value] of metaRows) {
      doc.fillColor(BRAND_THEME.secondaryText).font('Helvetica-Bold').text(label, 40, y, {
        width: 145,
      });
      doc.fillColor(BRAND_THEME.primaryText).font('Helvetica').text(String(value), 190, y, {
        width: doc.page.width - 230,
      });
      y += 18;
    }

    y += 12;

    // Participant Snapshot Table
    doc
      .fillColor(BRAND_THEME.primaryText)
      .fontSize(12)
      .font('Helvetica-Bold')
      .text(
        `Eligible Participant Snapshot (${session.participantSnapshot.length} Members)`,
        40,
        y
      );
    y += 18;

    doc.rect(40, y, doc.page.width - 80, 22).fill(BRAND_THEME.primaryGreen);
    doc.fillColor('#FFFFFF').fontSize(9).font('Helvetica-Bold');
    doc.text('Wheel #', 50, y + 6);
    doc.text('Member #', 110, y + 6);
    doc.text('Full Name', 210, y + 6);
    doc.text('Result', 440, y + 6);
    y += 22;

    doc.fontSize(9).font('Helvetica');
    for (let i = 0; i < session.participantSnapshot.length; i += 1) {
      if (y > doc.page.height - 70) {
        doc.addPage();
        y = 40;
      }
      const p = session.participantSnapshot[i];
      const isWinner = p.memberNumber === session.winner.memberNumber;
      const rowBg = isWinner
        ? BRAND_THEME.lightGreen
        : i % 2 === 0
        ? '#FFFFFF'
        : BRAND_THEME.background;

      doc.rect(40, y, doc.page.width - 80, 20).fill(rowBg);
      doc.fillColor(BRAND_THEME.primaryText);
      doc.text(String(p.wheelIndex), 50, y + 5);
      doc.text(p.memberNumber, 110, y + 5);
      doc.text(p.fullName, 210, y + 5, { width: 220 });
      doc
        .fillColor(isWinner ? BRAND_THEME.primaryGreen : BRAND_THEME.secondaryText)
        .font(isWinner ? 'Helvetica-Bold' : 'Helvetica')
        .text(isWinner ? 'WINNER' : 'ELIGIBLE', 440, y + 5);
      doc.font('Helvetica');
      y += 20;
    }

    doc.end();
  });

  return {
    filename: `draw-report-${session.drawSessionId}.pdf`,
    buffer: pdfBuffer,
  };
}

/**
 * Generates a CSV report for a single DrawSession including its participant snapshot.
 */
export async function generateDrawCsvReport(actorUser, drawSessionId) {
  const session = await loadAuthorizedDrawSession(actorUser, drawSessionId);
  const prizeAmount = decimalToString(session.winner?.prizeAmount) || '0.00';

  const headers = [
    'DrawSessionId',
    'SchemeCode',
    'CycleNumber',
    'Status',
    'WheelIndex',
    'MemberNumber',
    'FullName',
    'IsWinner',
    'PrizeAmount',
    'FinalizedAtUTC',
    'VerificationHash',
  ];

  const rows = session.participantSnapshot.map((p) => {
    const isWinner = p.memberNumber === session.winner.memberNumber;
    return [
      session.drawSessionId,
      session.schemeId?.schemeCode || '',
      session.cycleNumber,
      session.status,
      p.wheelIndex,
      p.memberNumber,
      p.fullName,
      isWinner ? 'YES' : 'NO',
      isWinner ? prizeAmount : '0.00',
      new Date(session.finalizedAt).toISOString(),
      session.verificationHash,
    ];
  });

  return {
    filename: `draw-report-${session.drawSessionId}.csv`,
    csv: buildCsv(headers, rows),
  };
}

/**
 * Generates a CSV history report across all draws of a scheme (Host) or platform (Super Admin).
 */
export async function generateDrawHistoryCsv({ actorUser, schemeId = null }) {
  const filter = {};
  let filenamePrefix = 'kuriconnect-all-draws';

  if (schemeId) {
    const scheme = await Scheme.findById(schemeId);
    if (!scheme) {
      throw new AppError('Scheme not found', 404, ERROR_CODES.NOT_FOUND);
    }
    if (
      actorUser.role !== ROLES.SUPER_ADMIN &&
      scheme.hostId.toString() !== actorUser._id.toString()
    ) {
      throw new AppError('Access denied for this scheme', 403, ERROR_CODES.FORBIDDEN);
    }
    filter.schemeId = scheme._id;
    filenamePrefix = `draw-history-${scheme.schemeCode}`;
  } else if (actorUser.role !== ROLES.SUPER_ADMIN) {
    filter.hostId = actorUser._id;
    filenamePrefix = 'host-draw-history';
  }

  const sessions = await DrawSession.find(filter)
    .populate('schemeId', 'schemeCode title mode jurisdiction')
    .sort({ finalizedAt: -1 })
    .lean();

  const headers = [
    'DrawSessionId',
    'SchemeCode',
    'SchemeTitle',
    'CycleNumber',
    'Status',
    'EligibleCount',
    'WinnerMemberNumber',
    'WinnerName',
    'PrizeAmount',
    'FinalizedAtUTC',
    'VerificationHash',
  ];

  const rows = sessions.map((s) => [
    s.drawSessionId,
    s.schemeId?.schemeCode || '',
    s.schemeId?.title || '',
    s.cycleNumber,
    s.status,
    s.participantSnapshot?.length || 0,
    s.winner?.memberNumber || '',
    s.winner?.fullName || '',
    decimalToString(s.winner?.prizeAmount) || '0.00',
    new Date(s.finalizedAt).toISOString(),
    s.verificationHash,
  ]);

  return {
    filename: `${filenamePrefix}.csv`,
    csv: buildCsv(headers, rows),
  };
}
