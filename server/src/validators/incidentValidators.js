const { body, query } = require('express-validator');
const { SEVERITIES, INCIDENT_STATUS } = require('../config/constants');
const { objectIdParam, pageQuery } = require('./common');

exports.list = [
  ...pageQuery,
  query('status').optional({ values: 'falsy' }).isIn(INCIDENT_STATUS).withMessage('Invalid status filter'),
  query('severity').optional({ values: 'falsy' }).isIn(SEVERITIES).withMessage('Invalid severity filter'),
  query('service').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid service filter'),
  query('assignedTo').optional({ values: 'falsy' }).custom((v) => v === 'me' || v === 'unassigned' || /^[a-f\d]{24}$/i.test(v)).withMessage('Invalid assignedTo filter'),
  query('sort').optional({ values: 'falsy' }).isIn(['createdAt', 'severity', 'updatedAt']).withMessage('sort must be createdAt, severity or updatedAt'),
  query('order').optional({ values: 'falsy' }).isIn(['asc', 'desc']).withMessage('order must be asc or desc'),
];

exports.id = [objectIdParam('id')];

exports.create = [
  body('title').isString().trim().isLength({ min: 3, max: 140 }).withMessage('Title must be 3-140 characters'),
  body('description').isString().trim().isLength({ min: 5, max: 4000 }).withMessage('Description must be 5-4000 characters'),
  body('service').isMongoId().withMessage('A valid affected service is required'),
  body('severity').isIn(SEVERITIES).withMessage('Severity must be Low, Medium, High or Critical'),
  body('assignedTo').optional({ values: 'null' }).isMongoId().withMessage('Invalid assignee'),
  body('alert').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid alert reference'),
];

exports.update = [
  objectIdParam('id'),
  body('title').optional().isString().trim().isLength({ min: 3, max: 140 }).withMessage('Title must be 3-140 characters'),
  body('description').optional().isString().trim().isLength({ min: 5, max: 4000 }).withMessage('Description must be 5-4000 characters'),
  body('service').optional().isMongoId().withMessage('Invalid service'),
  body('severity').optional().isIn(SEVERITIES).withMessage('Severity must be Low, Medium, High or Critical'),
];

exports.assign = [
  objectIdParam('id'),
  body('assignedTo').custom((v) => v === null || /^[a-f\d]{24}$/i.test(String(v))).withMessage('assignedTo must be a user id or null'),
];

exports.status = [
  objectIdParam('id'),
  body('status').isIn(INCIDENT_STATUS).withMessage('Status must be Open, Investigating or Resolved'),
  body('resolutionNotes').optional({ values: 'falsy' }).isString().trim().isLength({ max: 4000 }).withMessage('Resolution notes must be at most 4000 characters'),
];

exports.note = [
  objectIdParam('id'),
  body('content').isString().trim().isLength({ min: 2, max: 2000 }).withMessage('Note must be 2-2000 characters'),
];
