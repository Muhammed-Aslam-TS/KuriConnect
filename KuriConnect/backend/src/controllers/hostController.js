import * as hostService from '../services/hostService.js';
import * as planService from '../services/planService.js';

export async function getOverview(req, res) {
  const overview = await hostService.getHostOverview(req.user._id);
  res.status(200).json({ success: true, data: overview });
}

export async function getReferenceData(req, res) {
  const data = await hostService.getHostReferenceData(req.user._id);
  res.status(200).json({ success: true, data });
}

export async function listPlans(req, res) {
  const data = await hostService.listActivePremiumPlans(req.user._id);
  res.status(200).json({ success: true, data });
}

export async function subscribePlan(req, res) {
  const result = await planService.subscribeHostToPlan(req.user._id, req.body, req);
  res.status(200).json({
    success: true,
    message: `Subscribed to ${result.plan.name}`,
    data: result,
  });
}

export async function listSchemes(req, res) {
  const schemes = await hostService.listHostSchemes(req.user._id, req.validatedQuery || {});
  res.status(200).json({ success: true, data: { schemes } });
}

export async function createScheme(req, res) {
  const scheme = await hostService.createHostScheme(req.user._id, req.body);
  res.status(201).json({
    success: true,
    message: 'Scheme created in DRAFT state',
    data: { scheme },
  });
}

export async function updateScheme(req, res) {
  const scheme = await hostService.updateHostScheme(req.user._id, req.params.schemeId, req.body);
  res.status(200).json({
    success: true,
    message: 'Scheme updated successfully',
    data: { scheme },
  });
}

export async function submitCompliance(req, res) {
  const scheme = await hostService.submitSchemeForCompliance(req.user._id, req.params.schemeId);
  res.status(200).json({
    success: true,
    message: 'Scheme submitted for Super Admin legal & compliance review',
    data: { scheme },
  });
}

export async function listMembers(req, res) {
  const members = await hostService.listSchemeMembers(req.user._id, req.params.schemeId);
  res.status(200).json({ success: true, data: { members } });
}

export async function addMember(req, res) {
  const member = await hostService.addSchemeMember(req.user._id, req.params.schemeId, req.body);
  res.status(201).json({
    success: true,
    message: 'Member enrolled',
    data: { member },
  });
}

export async function listInstallments(req, res) {
  const data = await hostService.listSchemeInstallments(
    req.user._id,
    req.params.schemeId,
    req.validatedQuery?.cycle
  );
  res.status(200).json({ success: true, data });
}

export async function recordInstallment(req, res) {
  const installment = await hostService.recordInstallmentPayment(
    req.user._id,
    req.params.schemeId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: 'Installment recorded',
    data: { installment },
  });
}

export async function listAuctions(req, res) {
  const auctions = await hostService.listSchemeAuctions(req.user._id, req.params.schemeId);
  res.status(200).json({ success: true, data: { auctions } });
}

export async function openAuction(req, res) {
  const auction = await hostService.openCycleAuction(
    req.user._id,
    req.params.schemeId,
    req.body.cycleNumber
  );
  res.status(201).json({
    success: true,
    message: 'Cycle auction opened',
    data: { auction },
  });
}

export async function submitBid(req, res) {
  const auction = await hostService.submitAuctionBid(
    req.user._id,
    req.params.schemeId,
    req.params.auctionId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: 'Auction bid recorded',
    data: { auction },
  });
}

export async function finalizeAuction(req, res) {
  const auction = await hostService.finalizeAuction(
    req.user._id,
    req.params.schemeId,
    req.params.auctionId
  );
  res.status(200).json({
    success: true,
    message: 'Auction finalized',
    data: { auction },
  });
}
