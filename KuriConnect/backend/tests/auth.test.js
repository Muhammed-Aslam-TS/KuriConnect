import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/kuriconnect_phase1_test';
process.env.JWT_ACCESS_SECRET = 'kuriconnect_test_access_secret_minimum_32_characters_long';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.BCRYPT_ROUNDS = '10';

const { resetEnvCache } = await import('../src/config/env.js');
resetEnvCache();

const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { User } = await import('../src/models/User.js');
const { AuthAuditLog } = await import('../src/models/AuthAuditLog.js');
const { AUTH_AUDIT_EVENTS, KYC_STATUS, ROLES, USER_STATUS } = await import(
  '../src/config/constants.js'
);

const app = createApp();

describe('Phase 1: Backend Architecture, Auth & RBAC', () => {
  let superAdminCreds = {
    email: 'superadmin.test@kuriconnect.local',
    password: 'SuperAdmin!Test2026',
  };
  let hostCreds = {
    fullName: 'Green Crest Chit Host',
    email: 'host.test@kuriconnect.local',
    phone: '+919876543210',
    password: 'HostPass!Test2026',
    businessName: 'Green Crest Chits Pvt Ltd',
    licenseNumber: 'KL-CHIT-2026-88',
    jurisdiction: 'IN-KL',
  };
  let superAdminAccessToken = '';
  let hostId = '';
  let hostAccessToken = '';
  let hostRefreshToken = '';

  before(async () => {
    await connectDatabase(process.env.MONGODB_URI);
    await mongoose.connection.dropDatabase();

    const passwordHash = await bcrypt.hash(superAdminCreds.password, 10);
    await User.create({
      email: superAdminCreds.email,
      phone: '+919000000099',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      fullName: 'Test Super Admin',
      status: USER_STATUS.ACTIVE,
    });
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it('GET /api/v1/health returns UP with Green & White theme metadata', async () => {
    const res = await request(app).get('/api/v1/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.database, 'connected');
    assert.equal(res.body.theme.primaryGreen, '#166534');
  });

  it('POST /api/v1/auth/register-host creates pending host without leaking passwordHash', async () => {
    const res = await request(app).post('/api/v1/auth/register-host').send(hostCreds);
    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.role, ROLES.CHITTY_HOST);
    assert.equal(res.body.data.user.status, USER_STATUS.PENDING_APPROVAL);
    assert.equal(res.body.data.user.hostProfile.kycStatus, KYC_STATUS.PENDING);
    assert.equal(res.body.data.user.passwordHash, undefined);
    hostId = res.body.data.user._id;
  });

  it('rejects duplicate host registration with 409 Conflict', async () => {
    const res = await request(app).post('/api/v1/auth/register-host').send(hostCreds);
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'CONFLICT');
  });

  it('blocks login for unapproved host with 403 Forbidden', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: hostCreds.email, password: hostCreds.password });
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'FORBIDDEN');
  });

  it('strips NoSQL operator injection attempts safely on login', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $gt: '' }, password: 'anything' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  it('allows Super Admin login and host approval + KYC verification', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send(superAdminCreds);
    assert.equal(loginRes.status, 200);
    superAdminAccessToken = loginRes.body.data.tokens.accessToken;
    assert.ok(superAdminAccessToken);

    const listRes = await request(app)
      .get('/api/v1/auth/admin/hosts')
      .set('Authorization', `Bearer ${superAdminAccessToken}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.hosts.length, 1);

    const approveRes = await request(app)
      .patch(`/api/v1/auth/admin/hosts/${hostId}/status`)
      .set('Authorization', `Bearer ${superAdminAccessToken}`)
      .send({
        status: USER_STATUS.ACTIVE,
        kycStatus: KYC_STATUS.VERIFIED,
        kycNotes: 'License verified',
      });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.host.status, USER_STATUS.ACTIVE);
    assert.equal(approveRes.body.data.host.hostProfile.kycStatus, KYC_STATUS.VERIFIED);
  });

  it('allows approved host login, profile fetch, and theme preference update', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: hostCreds.email, password: hostCreds.password });
    assert.equal(loginRes.status, 200);
    hostAccessToken = loginRes.body.data.tokens.accessToken;
    hostRefreshToken = loginRes.body.data.tokens.refreshToken;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${hostAccessToken}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, hostCreds.email);

    const prefRes = await request(app)
      .patch('/api/v1/auth/me/preferences')
      .set('Authorization', `Bearer ${hostAccessToken}`)
      .send({ themePreference: 'DARK' });
    assert.equal(prefRes.status, 200);
    assert.equal(prefRes.body.data.user.themePreference, 'DARK');
  });

  it('enforces RBAC: Chitty Host cannot access Super Admin host governance routes', async () => {
    const listRes = await request(app)
      .get('/api/v1/auth/admin/hosts')
      .set('Authorization', `Bearer ${hostAccessToken}`);
    assert.equal(listRes.status, 403);
    assert.equal(listRes.body.error.code, 'FORBIDDEN');
  });

  it('rotates refresh tokens and revokes token family upon reuse attack', async () => {
    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: hostRefreshToken });
    assert.equal(refresh1.status, 200);
    const rotatedToken = refresh1.body.data.tokens.refreshToken;
    assert.notEqual(rotatedToken, hostRefreshToken);

    // Reusing the already-consumed original refresh token must trigger family revocation
    const reuseAttempt = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: hostRefreshToken });
    assert.equal(reuseAttempt.status, 401);

    // Now even the newer rotated token in the same family must be rejected
    const afterRevoke = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rotatedToken });
    assert.equal(afterRevoke.status, 401);

    const reuseAudit = await AuthAuditLog.findOne({
      eventType: AUTH_AUDIT_EVENTS.TOKEN_REUSE_DETECTED,
    });
    assert.ok(reuseAudit);
  });

  it('enforces append-only protection on AuthAuditLog', async () => {
    await assert.rejects(
      () => AuthAuditLog.updateMany({}, { $set: { email: 'tampered@evil.local' } }),
      /append-only/
    );
    await assert.rejects(() => AuthAuditLog.deleteMany({}), /append-only/);
  });
});
