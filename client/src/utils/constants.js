export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
export const INCIDENT_STATUSES = ['Open', 'Investigating', 'Resolved'];
export const SERVICE_STATUSES = ['Operational', 'Degraded', 'Down'];
export const CATEGORIES = ['API', 'Database', 'Frontend', 'Infrastructure', 'Messaging', 'Security', 'Other'];
export const ENVIRONMENTS = ['Production', 'Staging', 'Development'];
export const ROLES = ['ADMIN', 'ENGINEER', 'VIEWER'];
export const RESOURCE_TYPES = ['User', 'Service', 'Incident', 'Alert', 'Monitoring', 'Auth'];

// Mirrors the server's validated status transitions.
export const STATUS_TRANSITIONS = {
  Open: ['Investigating'],
  Investigating: ['Resolved', 'Open'],
  Resolved: ['Investigating'],
};

export const SIM_NOTICE = 'Simulated data - no real infrastructure is connected';
