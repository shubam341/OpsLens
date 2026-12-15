const { body, query } = require('express-validator');
const { objectIdParam } = require('./common');
const { SCENARIOS } = require('../services/monitoringService');

exports.metrics = [query('hours').optional({ values: 'falsy' }).isInt({ min: 1, max: 168 }).withMessage('hours must be between 1 and 168')];
exports.service = [
  objectIdParam('serviceId'),
  query('hours').optional({ values: 'falsy' }).isInt({ min: 1, max: 168 }).withMessage('hours must be between 1 and 168'),
];
exports.simulate = [
  body('serviceId').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid service'),
  body('scenario').optional().isIn(SCENARIOS).withMessage(`scenario must be one of: ${SCENARIOS.join(', ')}`),
  body('count').optional().isInt({ min: 1, max: 24 }).withMessage('count must be between 1 and 24').toInt(),
  body('updateServiceStatus').optional().isBoolean().withMessage('updateServiceStatus must be a boolean').toBoolean(),
];
