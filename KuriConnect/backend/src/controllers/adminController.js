import * as adminService from '../services/adminService.js';

export async function getOverview(_req, res) {
  const overview = await adminService.getAdminOverview();
  res.status(200).json({ success: true, data: overview });
}

export async function listSchemes(req, res) {
  const schemes = await adminService.listAllSchemes(req.validatedQuery || {});
  res.status(200).json({ success: true, data: { schemes } });
}

export async function reviewCompliance(req, res) {
  const result = await adminService.reviewSchemeCompliance(
    {
      schemeId: req.params.schemeId,
      ...req.body,
    },
    req.user
  );
  res.status(200).json({
    success: true,
    message: `Scheme compliance marked as ${result.complianceCheck.decision}`,
    data: result,
  });
}

export async function listComplianceChecks(req, res) {
  const checks = await adminService.listComplianceChecks(req.validatedQuery?.schemeId);
  res.status(200).json({ success: true, data: { complianceChecks: checks } });
}

export async function listJurisdictions(_req, res) {
  const jurisdictions = await adminService.listJurisdictionRules();
  res.status(200).json({ success: true, data: { jurisdictions } });
}

export async function upsertJurisdiction(req, res) {
  const code = req.params.code || req.body.jurisdictionCode;
  const jurisdiction = await adminService.upsertJurisdictionRule(code, req.body);
  res.status(200).json({
    success: true,
    message: 'Jurisdiction rule saved',
    data: { jurisdiction },
  });
}

export async function listTemplates(_req, res) {
  const templates = await adminService.listSchemeTemplates();
  res.status(200).json({ success: true, data: { templates } });
}

export async function createTemplate(req, res) {
  const template = await adminService.createSchemeTemplate(req.body);
  res.status(201).json({
    success: true,
    message: 'Scheme template created',
    data: { template },
  });
}

export async function updateTemplate(req, res) {
  const template = await adminService.updateSchemeTemplate(req.params.templateId, req.body);
  res.status(200).json({
    success: true,
    message: 'Scheme template updated',
    data: { template },
  });
}

export async function updateHost(req, res) {
  const host = await adminService.updateHostByAdmin(
    req.params.hostId,
    req.body,
    req.user,
    req
  );
  res.status(200).json({
    success: true,
    message: 'Chitty Host updated',
    data: { host },
  });
}

export async function listDrawSessions(req, res) {
  const sessions = await adminService.listDrawSessionsAdmin(req.validatedQuery || {});
  res.status(200).json({ success: true, data: { drawSessions: sessions } });
}

export async function listCancellations(req, res) {
  const requests = await adminService.listCancellationRequestsAdmin(req.validatedQuery || {});
  res.status(200).json({ success: true, data: { cancellationRequests: requests } });
}

export async function listAuditLogs(req, res) {
  const logs = await adminService.listAuditLogsAdmin(req.validatedQuery || {});
  res.status(200).json({ success: true, data: logs });
}

export async function listPlans(_req, res) {
  const plans = await adminService.listPremiumPlansAdmin();
  res.status(200).json({ success: true, data: { plans } });
}

export async function createPlan(req, res) {
  const plan = await adminService.createPremiumPlan(req.body);
  res.status(201).json({
    success: true,
    message: 'Premium plan created',
    data: { plan },
  });
}

export async function updatePlan(req, res) {
  const plan = await adminService.updatePremiumPlan(req.params.planId, req.body);
  res.status(200).json({
    success: true,
    message: 'Premium plan updated',
    data: { plan },
  });
}

export async function deletePlan(req, res) {
  await adminService.deletePremiumPlan(req.params.planId);
  res.status(200).json({
    success: true,
    message: 'Premium plan deleted',
  });
}
