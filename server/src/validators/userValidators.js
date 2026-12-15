const { body, query } = require('express-validator');
const { ROLES } = require('../config/constants');
const { objectIdParam, pageQuery } = require('./common');

exports.list = [
  ...pageQuery,
  query('role').optional({ values: 'falsy' }).isIn(Object.values(ROLES)).withMessage('Invalid role'),
  query('isActive').optional({ values: 'falsy' }).isIn(['true', 'false']).withMessage('isActive must be true or false'),
];
exports.id = [objectIdParam('id')];
exports.update = [
  objectIdParam('id'),
  body('name').optional().isString().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters'),
  body('email').optional().isString().trim().isEmail().withMessage('A valid email is required').normalizeEmail({ gmail_remove_dots: false }),
  body('role').optional().isIn(Object.values(ROLES)).withMessage('Invalid role'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean').toBoolean(),
];
