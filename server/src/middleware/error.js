const config = require('../config/env');

exports.notFound = (req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
};

// eslint-disable-next-line no-unused-vars
exports.errorHandler = (err, req, res, next) => {
  let status = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors;

  if (err.name === 'ValidationError' && !err.isOperational) {
    status = 422;
    errors = Object.values(err.errors || {}).map((e) => ({ field: e.path, message: e.message }));
    message = (errors[0] && errors[0].message) || 'Validation failed';
  } else if (err.name === 'CastError') {
    status = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `A record with this ${field} already exists`;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON body';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body too large';
  } else if (message && message.startsWith('CORS')) {
    status = 403;
  }

  if (status >= 500) {
    if (!config.isTest) console.error('[error]', err);
    if (config.isProd) message = 'Internal server error';
  }

  const body = { success: false, message };
  if (errors) body.errors = errors;
  if (!config.isProd && status >= 500) body.stack = err.stack;
  res.status(status).json(body);
};
