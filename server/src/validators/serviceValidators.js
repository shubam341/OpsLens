const { body, query } = require('express-validator');
const { SERVICE_STATUS, SERVICE_CATEGORIES, ENVIRONMENTS } = require('../config/constants');
const { objectIdParam, pageQuery } = require('./common');

const thresholdRules = ['cpu', 'memory', 'responseTime'].flatMap((m) => [
  body(`thresholds.${m}.warning`).optional().isFloat({ min: 0 }).withMessage(`${m} warning threshold must be a positive number`).toFloat(),
  body(`thresholds.${m}.critical`).optional().isFloat({ min: 0 }).withMessage(`${m} critical threshold must be a positive number`).toFloat(),
  body(`thresholds.${m}`).optional().custom((v) => {
    if (v && v.warning != null && v.critical != null && Number(v.warning) >= Number(v.critical)) {
      throw new Error(`${m} warning threshold must be lower than the critical threshold`);
    }
    return true;
  }),
]);

const fields = (required) => {
  const opt = (chain) => (required ? chain : chain.optional());
  return [
    opt(body('name')).isString().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters'),
    body('key').optional({ values: 'falsy' }).isString().trim().toLowerCase()
      .matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).withMessage('Identifier may contain lowercase letters, numbers and hyphens only')
      .isLength({ max: 60 }).withMessage('Identifier must be at most 60 characters'),
    body('description').optional({ values: 'falsy' }).isString().trim().isLength({ max: 500 }).withMessage('Description must be at most 500 characters'),
    body('category').optional().isIn(SERVICE_CATEGORIES).withMessage('Invalid category'),
    body('environment').optional().isIn(ENVIRONMENTS).withMessage('Invalid environment'),
    opt(body('team')).isString().trim().isLength({ min: 1, max: 80 }).withMessage('Owner team is required (max 80 characters)'),
    body('endpointUrl').optional({ values: 'falsy' }).isURL({ require_protocol: true, protocols: ['http', 'https'] }).withMessage('Endpoint URL must be a valid http(s) URL'),
    body('status').optional().isIn(SERVICE_STATUS).withMessage('Invalid status'),
    ...thresholdRules,
  ];
};

exports.create = fields(true);
exports.update = [objectIdParam('id'), ...fields(false)];
exports.id = [objectIdParam('id')];
exports.list = [
  ...pageQuery,
  query('status').optional({ values: 'falsy' }).isIn(SERVICE_STATUS).withMessage('Invalid status filter'),
  query('environment').optional({ values: 'falsy' }).isIn(ENVIRONMENTS).withMessage('Invalid environment filter'),
  query('category').optional({ values: 'falsy' }).isIn(SERVICE_CATEGORIES).withMessage('Invalid category filter'),
];
