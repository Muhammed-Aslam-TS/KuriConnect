import * as authService from '../services/authService.js';

export async function registerHost(req, res) {
  const host = await authService.registerChittyHost(req.body, req);
  res.status(201).json({
    success: true,
    message: 'Chitty Host registration submitted for Super Admin approval.',
    data: { user: host },
  });
}

export async function login(req, res) {
  const result = await authService.loginUser(req.body, req);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function refresh(req, res) {
  const result = await authService.rotateRefreshToken(req.body.refreshToken, req);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function logout(req, res) {
  await authService.logoutSession(
    {
      userId: req.user._id,
      rawRefreshToken: req.body.refreshToken,
      logoutAll: req.body.logoutAll,
    },
    req
  );
  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
}

export async function getMe(req, res) {
  res.status(200).json({
    success: true,
    data: { user: req.user },
  });
}

export async function updatePreferences(req, res) {
  const user = await authService.updateThemePreference(
    req.user._id,
    req.body.themePreference
  );
  res.status(200).json({
    success: true,
    data: { user },
  });
}

export async function changePassword(req, res) {
  await authService.changePassword(req.user._id, req.body, req);
  res.status(200).json({
    success: true,
    message: 'Password updated successfully. Please sign in again.',
  });
}

export async function listHosts(req, res) {
  const hosts = await authService.listHosts(req.validatedQuery || {});
  res.status(200).json({
    success: true,
    data: { hosts },
  });
}

export async function updateHostStatus(req, res) {
  const host = await authService.updateHostGovernanceStatus(
    {
      hostId: req.params.hostId,
      ...req.body,
    },
    req.user,
    req
  );
  res.status(200).json({
    success: true,
    message: 'Host status updated successfully',
    data: { host },
  });
}
