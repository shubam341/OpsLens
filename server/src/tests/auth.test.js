const h = require('./helpers');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');

beforeAll(h.setup);
afterAll(h.teardown);
beforeEach(h.clear);

describe('Auth', () => {
  const body = { name: 'New Person', email: 'new@test.dev', password: 'Passw0rd!x' };

  test('registration creates a VIEWER and hashes the password', async () => {
    const res = await h.api().post('/api/auth/register').send(body);
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('VIEWER');
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.token).toBeTruthy();
    const stored = await User.findOne({ email: body.email }).select('+password');
    expect(stored.password).not.toBe(body.password);
    expect(stored.password).toMatch(/^\$2[aby]\$/);
  });

  test('registration ignores an attempted ADMIN role', async () => {
    const res = await h.api().post('/api/auth/register').send({ ...body, role: 'ADMIN' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('VIEWER');
  });

  test('registration validates input and rejects duplicates', async () => {
    expect((await h.api().post('/api/auth/register').send({ ...body, password: 'short' })).status).toBe(422);
    expect((await h.api().post('/api/auth/register').send({ ...body, email: 'nope' })).status).toBe(422);
    await h.api().post('/api/auth/register').send(body);
    expect((await h.api().post('/api/auth/register').send(body)).status).toBe(409);
  });

  test('login succeeds with valid credentials and logs activity', async () => {
    await h.api().post('/api/auth/register').send(body);
    const res = await h.api().post('/api/auth/login').send({ email: body.email, password: body.password });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeTruthy();
    expect(await ActivityLog.countDocuments({ action: 'USER_LOGIN' })).toBe(1);
  });

  test('login rejects invalid credentials with a generic message', async () => {
    await h.api().post('/api/auth/register').send(body);
    const bad = await h.api().post('/api/auth/login').send({ email: body.email, password: 'wrongpass1' });
    const unknown = await h.api().post('/api/auth/login').send({ email: 'ghost@test.dev', password: 'wrongpass1' });
    expect(bad.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(bad.body.message).toBe(unknown.body.message);
  });

  test('deactivated users cannot log in or use existing tokens', async () => {
    const { user, token } = await h.makeUser('ENGINEER');
    await User.updateOne({ _id: user._id }, { isActive: false });
    expect((await h.api().post('/api/auth/login').send({ email: user.email, password: 'Passw0rd!test' })).status).toBe(403);
    expect((await h.api().get('/api/auth/me').set(h.authed(token))).status).toBe(403);
  });

  test('protected routes require a valid token', async () => {
    expect((await h.api().get('/api/auth/me')).status).toBe(401);
    expect((await h.api().get('/api/auth/me').set(h.authed('garbage'))).status).toBe(401);
    const { token } = await h.makeUser('VIEWER');
    const res = await h.api().get('/api/auth/me').set(h.authed(token));
    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('VIEWER');
  });

  test('changing password invalidates old tokens and returns a new one', async () => {
    const { token } = await h.makeUser('ENGINEER');
    const res = await h.api().patch('/api/auth/password').set(h.authed(token))
      .send({ currentPassword: 'Passw0rd!test', newPassword: 'N3wPassword!' });
    expect(res.status).toBe(200);
    expect((await h.api().get('/api/auth/me').set(h.authed(token))).status).toBe(401);
    expect((await h.api().get('/api/auth/me').set(h.authed(res.body.data.token))).status).toBe(200);
    const wrong = await h.api().patch('/api/auth/password').set(h.authed(res.body.data.token))
      .send({ currentPassword: 'incorrect1', newPassword: 'An0therPass!' });
    expect(wrong.status).toBe(400);
  });

  test('logout is recorded', async () => {
    const { token } = await h.makeUser('VIEWER');
    expect((await h.api().post('/api/auth/logout').set(h.authed(token))).status).toBe(200);
    expect(await ActivityLog.countDocuments({ action: 'USER_LOGOUT' })).toBe(1);
  });
});
