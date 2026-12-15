import api, { clean } from './api';

const get = (url, params) => api.get(url, { params: clean(params) }).then((r) => r.data);
const unwrap = (p) => p.then((r) => r.data);

export const authApi = {
  login: (body) => unwrap(api.post('/auth/login', body)),
  register: (body) => unwrap(api.post('/auth/register', body)),
  me: () => unwrap(api.get('/auth/me')),
  logout: () => unwrap(api.post('/auth/logout')),
  updateProfile: (body) => unwrap(api.patch('/auth/profile', body)),
  changePassword: (body) => unwrap(api.patch('/auth/password', body)),
};

export const userApi = {
  list: (p) => get('/users', p),
  assignable: () => get('/users/assignable'),
  update: (id, body) => unwrap(api.patch(`/users/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/users/${id}`)),
};

export const serviceApi = {
  list: (p) => get('/services', p),
  options: () => get('/services/options'),
  get: (id) => get(`/services/${id}`),
  create: (body) => unwrap(api.post('/services', body)),
  update: (id, body) => unwrap(api.patch(`/services/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/services/${id}`)),
};

export const incidentApi = {
  list: (p) => get('/incidents', p),
  get: (id) => get(`/incidents/${id}`),
  create: (body) => unwrap(api.post('/incidents', body)),
  update: (id, body) => unwrap(api.patch(`/incidents/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/incidents/${id}`)),
  assign: (id, assignedTo) => unwrap(api.patch(`/incidents/${id}/assign`, { assignedTo })),
  changeStatus: (id, body) => unwrap(api.patch(`/incidents/${id}/status`, body)),
  addNote: (id, content) => unwrap(api.post(`/incidents/${id}/notes`, { content })),
};

export const alertApi = {
  list: (p) => get('/alerts', p),
  get: (id) => get(`/alerts/${id}`),
  unreadCount: () => get('/alerts/unread-count'),
  acknowledge: (id) => unwrap(api.patch(`/alerts/${id}/acknowledge`)),
  linkIncident: (id, incidentId) => unwrap(api.patch(`/alerts/${id}/link-incident`, { incidentId })),
};

export const monitoringApi = {
  overview: (p) => get('/monitoring/metrics', p),
  service: (id, p) => get(`/monitoring/services/${id}`, p),
  simulate: (body) => unwrap(api.post('/monitoring/simulate', body)),
};

export const dashboardApi = {
  summary: () => get('/dashboard/summary'),
  analytics: (p) => get('/dashboard/analytics', p),
};

export const activityApi = { list: (p) => get('/activity', p) };
