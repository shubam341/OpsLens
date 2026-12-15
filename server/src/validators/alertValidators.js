const { body, query } = require('express-validator');
const { SEVERITIES } = require('../config/constants');
const { objectIdParam, pageQuery } = require('./common');

exports.list = [
  ...pageQuery,
  query('severity').optional({ values: 'falsy' }).isIn(SEVERITIES).withMessage('Invalid severity filter'),
  query('acknowledged').optional({ values: 'falsy' }).isIn(['true', 'false']).withMessage('acknowledged must be true or false'),
  query('service').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid service filter'),
];
exports.id = [objectIdParam('id')];
exports.link = [
  objectIdParam('id'),
  body('incidentId').custom((v) => v === null || /^[a-f\d]{24}$/i.test(String(v))).withMessage('incidentId must be an incident id or null'),
];
