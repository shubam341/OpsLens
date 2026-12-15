const jwt = require('jsonwebtoken');
const config = require('../config/env');

exports.signToken = (user) =>
  jwt.sign({ sub: String(user._id), tv: user.tokenVersion || 0 }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });

exports.verifyToken = (token) => jwt.verify(token, config.jwtSecret);
