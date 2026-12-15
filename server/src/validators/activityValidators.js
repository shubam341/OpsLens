const { query } = require('express-validator');
const { RESOURCE_TYPES } = require('../config/constants');
const { pageQuery } = require('./common');

exports.list = [
  ...pageQuery,
  query('resourceType').optional({ values: 'falsy' }).isIn(RESOURCE_TYPES).withMessage('Invalid resource type'),
  query('user').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid user filter'),
  query('from').optional({ values: 'falsy' }).isISO8601().withMessage('from must be an ISO date'),
  query('to').optional({ values: 'falsy' }).isISO8601().withMessage('to must be an ISO date'),
];
