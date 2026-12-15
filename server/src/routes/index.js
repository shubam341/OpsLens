const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { authLimiter, simulationLimiter } = require('../middleware/rateLimiters');
const { ROLES } = require('../config/constants');
const { ADMIN, ENGINEER } = ROLES;

const auth = require('../controllers/authController');
const users = require('../controllers/userController');
const services = require('../controllers/serviceController');
const incidents = require('../controllers/incidentController');
const alerts = require('../controllers/alertController');
const monitoring = require('../controllers/monitoringController');
const dashboard = require('../controllers/dashboardController');
const activityCtl = require('../controllers/activityController');

const v = {
  auth: require('../validators/authValidators'),
  user: require('../validators/userValidators'),
  service: require('../validators/serviceValidators'),
  incident: require('../validators/incidentValidators'),
  alert: require('../validators/alertValidators'),
  monitoring: require('../validators/monitoringValidators'),
  activity: require('../validators/activityValidators'),
};

const router = express.Router();

router.get('/health', (req, res) => res.json({ success: true, status: 'ok', time: new Date().toISOString() }));

// Auth
router.post('/auth/register', authLimiter, v.auth.register, validate, auth.register);
router.post('/auth/login', authLimiter, v.auth.login, validate, auth.login);
router.get('/auth/me', protect, auth.me);
router.post('/auth/logout', protect, auth.logout);
router.patch('/auth/profile', protect, v.auth.updateProfile, validate, auth.updateProfile);
router.patch('/auth/password', protect, authLimiter, v.auth.changePassword, validate, auth.changePassword);

// Everything below requires authentication
router.use(protect);

// Users
router.get('/users/assignable', authorize(ADMIN, ENGINEER), users.assignable);
router.get('/users', authorize(ADMIN), v.user.list, validate, users.list);
router.get('/users/:id', authorize(ADMIN), v.user.id, validate, users.get);
router.patch('/users/:id', authorize(ADMIN), v.user.update, validate, users.update);
router.delete('/users/:id', authorize(ADMIN), v.user.id, validate, users.remove);

// Services
router.get('/services/options', services.options);
router.get('/services', v.service.list, validate, services.list);
router.post('/services', authorize(ADMIN), v.service.create, validate, services.create);
router.get('/services/:id', v.service.id, validate, services.get);
router.patch('/services/:id', authorize(ADMIN), v.service.update, validate, services.update);
router.delete('/services/:id', authorize(ADMIN), v.service.id, validate, services.remove);

// Incidents
router.get('/incidents', v.incident.list, validate, incidents.list);
router.post('/incidents', authorize(ADMIN, ENGINEER), v.incident.create, validate, incidents.create);
router.get('/incidents/:id', v.incident.id, validate, incidents.get);
router.patch('/incidents/:id', authorize(ADMIN, ENGINEER), v.incident.update, validate, incidents.update);
router.delete('/incidents/:id', authorize(ADMIN), v.incident.id, validate, incidents.remove);
router.patch('/incidents/:id/assign', authorize(ADMIN, ENGINEER), v.incident.assign, validate, incidents.assign);
router.patch('/incidents/:id/status', authorize(ADMIN, ENGINEER), v.incident.status, validate, incidents.changeStatus);
router.post('/incidents/:id/notes', authorize(ADMIN, ENGINEER), v.incident.note, validate, incidents.addNote);

// Alerts
router.get('/alerts/unread-count', alerts.unreadCount);
router.get('/alerts', v.alert.list, validate, alerts.list);
router.get('/alerts/:id', v.alert.id, validate, alerts.get);
router.patch('/alerts/:id/acknowledge', authorize(ADMIN, ENGINEER), v.alert.id, validate, alerts.acknowledge);
router.patch('/alerts/:id/link-incident', authorize(ADMIN, ENGINEER), v.alert.link, validate, alerts.linkIncident);

// Monitoring (simulated)
router.get('/monitoring/metrics', v.monitoring.metrics, validate, monitoring.overview);
router.get('/monitoring/services/:serviceId', v.monitoring.service, validate, monitoring.serviceDetail);
router.post('/monitoring/simulate', authorize(ADMIN, ENGINEER), simulationLimiter, v.monitoring.simulate, validate, monitoring.simulate);

// Dashboard
router.get('/dashboard/summary', dashboard.summary);
router.get('/dashboard/analytics', dashboard.analytics);

// Activity
router.get('/activity', v.activity.list, validate, activityCtl.list);

module.exports = router;
