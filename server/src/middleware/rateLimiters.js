const rateLimit = require('express-rate-limit');
const config = require('../config/env');

const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.isTest,
    message: { success: false, message },
  });

exports.apiLimiter = make(15 * 60 * 1000, 600, 'Too many requests, please try again later');
exports.authLimiter = make(15 * 60 * 1000, 30, 'Too many authentication attempts, please try again in 15 minutes');
exports.simulationLimiter = make(60 * 1000, 20, 'Simulation is rate limited, please wait a moment');
