import {
  AUCTION_TIEBREAK_MODES,
  BILLING_CYCLES,
  PRIZE_FORMULAS,
  SCHEME_MODES,
} from '../config/constants.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { getEnv } from '../config/env.js';
import {
  ensureAllIndexes,
  JurisdictionRule,
  PremiumPlan,
  SchemeTemplate,
} from '../models/index.js';
import { toDecimal128 } from '../utils/decimal.js';

export async function seedReferenceData() {
  const jurisdictions = [
    {
      jurisdictionCode: 'IN-KL',
      name: 'Kerala (Chit / Kuri Regulated)',
      permittedModes: [SCHEME_MODES.AUCTION, SCHEME_MODES.DRAW, SCHEME_MODES.HYBRID],
      requiresGovernmentPermit: true,
      requiresSecurityDeposit: true,
      maxCommissionPercent: toDecimal128('5.00'),
      regulatoryNotes:
        'Draw and auction operations require valid permit, registered agreement, and security deposit verification.',
    },
    {
      jurisdictionCode: 'IN-TN',
      name: 'Tamil Nadu (Auction Chit Regulated)',
      permittedModes: [SCHEME_MODES.AUCTION],
      requiresGovernmentPermit: true,
      requiresSecurityDeposit: true,
      maxCommissionPercent: toDecimal128('5.00'),
      regulatoryNotes: 'Auction-only chit operations permitted under regional compliance rules.',
    },
    {
      jurisdictionCode: 'IN-KA',
      name: 'Karnataka (Chit Regulated)',
      permittedModes: [SCHEME_MODES.AUCTION, SCHEME_MODES.HYBRID],
      requiresGovernmentPermit: true,
      requiresSecurityDeposit: true,
      maxCommissionPercent: toDecimal128('5.00'),
      regulatoryNotes: 'Hybrid draw fallback permitted only with explicit regulatory endorsement.',
    },
  ];

  for (const item of jurisdictions) {
    await JurisdictionRule.updateOne(
      { jurisdictionCode: item.jurisdictionCode },
      { $setOnInsert: item },
      { upsert: true }
    );
  }

  const templates = [
    {
      templateCode: 'KURI-DRAW-STANDARD-V1',
      name: 'Standard Monthly Lucky Draw Kuri',
      version: '1.0.0',
      supportedModes: [SCHEME_MODES.DRAW],
      agreementSummary:
        'Fixed-pool monthly draw scheme with zero-arrears eligibility and single-win-per-member rule.',
      defaultRules: {
        allowDuplicateWinners: false,
        minPaidInstallmentsForEligibility: 1,
        requireZeroArrears: true,
        graceCycles: 0,
        prizeCalculationFormula: PRIZE_FORMULAS.FIXED_POOL,
        minAuctionDiscountPercent: toDecimal128('0.00'),
        maxAuctionDiscountPercent: toDecimal128('0.00'),
        auctionTieBreakMode: AUCTION_TIEBREAK_MODES.SERVER_TIEBREAK_DRAW,
      },
    },
    {
      templateCode: 'KURI-AUCTION-STANDARD-V1',
      name: 'Standard Discount Auction Chitty',
      version: '1.0.0',
      supportedModes: [SCHEME_MODES.AUCTION, SCHEME_MODES.HYBRID],
      agreementSummary:
        'Auction-based chitty with configurable discount bounds and equal dividend distribution.',
      defaultRules: {
        allowDuplicateWinners: false,
        minPaidInstallmentsForEligibility: 1,
        requireZeroArrears: true,
        graceCycles: 0,
        prizeCalculationFormula: PRIZE_FORMULAS.DISCOUNT_DIVIDEND,
        minAuctionDiscountPercent: toDecimal128('5.00'),
        maxAuctionDiscountPercent: toDecimal128('30.00'),
        auctionTieBreakMode: AUCTION_TIEBREAK_MODES.EARLIEST_BID,
      },
    },
  ];

  for (const tpl of templates) {
    await SchemeTemplate.updateOne(
      { templateCode: tpl.templateCode },
      { $setOnInsert: tpl },
      { upsert: true }
    );
  }

  const plans = [
    {
      planCode: 'STARTER_FREE',
      name: 'Starter Free',
      description: 'Essential plan for small Chitty Hosts getting started.',
      price: toDecimal128('0.00'),
      currency: 'INR',
      billingCycle: BILLING_CYCLES.MONTHLY,
      maxActiveSchemes: 3,
      maxMembersPerScheme: 25,
      luckyDrawEnabled: true,
      pdfReportsEnabled: true,
      features: ['Up to 3 active schemes', 'Server-side Lucky Draw', 'PDF & CSV reports'],
      isPopular: false,
      isActive: true,
    },
    {
      planCode: 'GROWTH_PRO',
      name: 'Growth Pro',
      description: 'Best for growing Chitty Foremen managing multiple monthly pools.',
      price: toDecimal128('999.00'),
      currency: 'INR',
      billingCycle: BILLING_CYCLES.MONTHLY,
      maxActiveSchemes: 25,
      maxMembersPerScheme: 200,
      luckyDrawEnabled: true,
      pdfReportsEnabled: true,
      features: [
        'Up to 25 active schemes',
        'Up to 200 members per scheme',
        'Priority Draw Certificates & Audit Exports',
      ],
      isPopular: true,
      isActive: true,
    },
    {
      planCode: 'ENTERPRISE_CHIT',
      name: 'Enterprise Unlimited',
      description: 'Unlimited schemes and capacity for large regional chit organizations.',
      price: toDecimal128('8999.00'),
      currency: 'INR',
      billingCycle: BILLING_CYCLES.YEARLY,
      maxActiveSchemes: -1,
      maxMembersPerScheme: 500,
      luckyDrawEnabled: true,
      pdfReportsEnabled: true,
      features: [
        'Unlimited active schemes',
        'Up to 500 members per scheme',
        'Full Audit Archive & Custom Templates',
      ],
      isPopular: false,
      isActive: true,
    },
  ];

  for (const plan of plans) {
    await PremiumPlan.updateOne(
      { planCode: plan.planCode },
      { $setOnInsert: plan },
      { upsert: true }
    );
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const env = getEnv();
  connectDatabase(env.MONGODB_URI)
    .then(async () => {
      await ensureAllIndexes();
      await seedReferenceData();
      console.log('[SeedDB] Reference jurisdiction rules, scheme templates, and indexes ensured.');
      await disconnectDatabase();
    })
    .catch(async (err) => {
      console.error('[SeedDB] Failed:', err);
      await disconnectDatabase();
      process.exit(1);
    });
}
