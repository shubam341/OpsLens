const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Service = require('../models/Service');
const { signToken } = require('../utils/token');

const setup = async () => { await connectDB(); };
const teardown = async () => { await mongoose.connection.dropDatabase(); await disconnectDB(); };
const clear = async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
};

async function makeUser(role = 'VIEWER', overrides = {}) {
  const n = Math.random().toString(36).slice(2, 8);
  const user = await User.create({ name: `${role} ${n}`, email: `${role.toLowerCase()}.${n}@test.dev`, password: 'Passw0rd!test', role, ...overrides });
  return { user, token: signToken(user) };
}
const authed = (token) => ({ Authorization: `Bearer ${token}` });
const api = () => request(app);

async function makeService(overrides = {}) {
  const n = Math.random().toString(36).slice(2, 8);
  return Service.create({ name: `Svc ${n}`, key: `svc-${n}`, team: 'Platform', ...overrides });
}

module.exports = { setup, teardown, clear, makeUser, authed, api, makeService };
