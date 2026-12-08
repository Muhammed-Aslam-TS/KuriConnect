import crypto from 'node:crypto';
import * as luckyDrawService from '../services/luckyDrawService.js';
import * as reportService from '../services/reportService.js';

export async function getEligibleMembers(req, res) {
  const result = await luckyDrawService.getEligibleMembersForDraw(
    req.user,
    req.params.schemeId,
    req.validatedQuery?.cycle,
    req
  );
  res.status(200).json({ success: true, data: result });
}

export async function executeDraw(req, res) {
  const headerKey = req.headers['idempotency-key'];
  const idempotencyKey =
    (typeof headerKey === 'string' && headerKey.trim()) ||
    req.body.idempotencyKey ||
    crypto.randomUUID();

  const result = await luckyDrawService.executeServerSideDraw(
    req.user,
    req.params.schemeId,
    {
      cycleNumber: req.body.cycleNumber,
      idempotencyKey,
    },
    req
  );

  res.status(result.idempotentReplay ? 200 : 201).json({
    success: true,
    message: result.idempotentReplay
      ? 'Returned existing draw session for idempotency key'
      : 'Lucky Draw executed and finalized on server',
    data: result,
  });
}

export async function getHostDrawHistory(req, res) {
  const sessions = await luckyDrawService.listHostDrawHistory(req.user, req.params.schemeId);
  res.status(200).json({ success: true, data: { drawSessions: sessions } });
}

export async function getDrawDetail(req, res) {
  const session = await luckyDrawService.getDrawSessionDetail(
    req.user,
    req.params.drawSessionId
  );
  res.status(200).json({ success: true, data: { drawSession: session } });
}

export async function verifyDraw(req, res) {
  const result = await luckyDrawService.verifyDrawIntegrity(
    req.user,
    req.params.drawSessionId,
    req
  );
  res.status(200).json({ success: true, data: result });
}

export async function submitCancellationRequest(req, res) {
  const cancellationRequest = await luckyDrawService.requestDrawCancellation(
    req.user,
    req.params.drawSessionId,
    req.body,
    req
  );
  res.status(201).json({
    success: true,
    message: 'Draw cancellation request submitted for Super Admin review',
    data: { cancellationRequest },
  });
}

export async function resolveCancellation(req, res) {
  const result = await luckyDrawService.resolveDrawCancellation(
    req.user,
    req.params.requestId,
    req.body,
    req
  );
  res.status(200).json({
    success: true,
    message: `Cancellation request ${req.body.decision.toLowerCase()}`,
    data: result,
  });
}

export async function downloadDrawPdf(req, res) {
  const { filename, buffer } = await reportService.generateDrawPdfReport(
    req.user,
    req.params.drawSessionId
  );
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(buffer);
}

export async function downloadDrawCsv(req, res) {
  const { filename, csv } = await reportService.generateDrawCsvReport(
    req.user,
    req.params.drawSessionId
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(csv);
}

export async function downloadSchemeHistoryCsv(req, res) {
  const { filename, csv } = await reportService.generateDrawHistoryCsv({
    actorUser: req.user,
    schemeId: req.params.schemeId,
  });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(csv);
}

export async function downloadAdminAllDrawsCsv(req, res) {
  const { filename, csv } = await reportService.generateDrawHistoryCsv({
    actorUser: req.user,
    schemeId: req.validatedQuery?.schemeId || null,
  });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(csv);
}
