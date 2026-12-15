module.exports = {
  ROLES: { ADMIN: 'ADMIN', ENGINEER: 'ENGINEER', VIEWER: 'VIEWER' },
  SERVICE_STATUS: ['Operational', 'Degraded', 'Down'],
  SERVICE_CATEGORIES: ['API', 'Database', 'Frontend', 'Infrastructure', 'Messaging', 'Security', 'Other'],
  ENVIRONMENTS: ['Production', 'Staging', 'Development'],
  SEVERITIES: ['Low', 'Medium', 'High', 'Critical'],
  SEVERITY_RANK: { Low: 1, Medium: 2, High: 3, Critical: 4 },
  INCIDENT_STATUS: ['Open', 'Investigating', 'Resolved'],
  // Allowed incident status transitions
  STATUS_TRANSITIONS: {
    Open: ['Investigating'],
    Investigating: ['Resolved', 'Open'],
    Resolved: ['Investigating'],
  },
  RESOURCE_TYPES: ['User', 'Service', 'Incident', 'Alert', 'Monitoring', 'Auth'],
  METRICS: ['cpu', 'memory', 'responseTime'],
};
