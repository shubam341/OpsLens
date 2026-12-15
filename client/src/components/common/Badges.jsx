const cx = (...c) => c.filter(Boolean).join(' ');

const Pill = ({ tone, children, dot, className }) => (
  <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset', tone, className)}>
    {dot && <span className={cx('h-1.5 w-1.5 rounded-full', dot)} aria-hidden="true" />}
    {children}
  </span>
);

const SEVERITY = {
  Critical: ['bg-red-50 text-red-700 ring-red-200', 'bg-red-500'],
  High: ['bg-orange-50 text-orange-700 ring-orange-200', 'bg-orange-500'],
  Medium: ['bg-amber-50 text-amber-800 ring-amber-200', 'bg-amber-500'],
  Low: ['bg-slate-100 text-slate-700 ring-slate-200', 'bg-slate-400'],
};
export const SeverityBadge = ({ severity }) => {
  const [tone, dot] = SEVERITY[severity] || SEVERITY.Low;
  return <Pill tone={tone} dot={dot}>{severity}</Pill>;
};

const INCIDENT = {
  Open: ['bg-red-50 text-red-700 ring-red-200', 'bg-red-500'],
  Investigating: ['bg-blue-50 text-blue-700 ring-blue-200', 'bg-blue-500'],
  Resolved: ['bg-emerald-50 text-emerald-700 ring-emerald-200', 'bg-emerald-500'],
};
export const IncidentStatusBadge = ({ status }) => {
  const [tone, dot] = INCIDENT[status] || INCIDENT.Open;
  return <Pill tone={tone} dot={dot}>{status}</Pill>;
};

const SERVICE = {
  Operational: ['bg-emerald-50 text-emerald-700 ring-emerald-200', 'bg-emerald-500'],
  Degraded: ['bg-amber-50 text-amber-800 ring-amber-200', 'bg-amber-500'],
  Down: ['bg-red-50 text-red-700 ring-red-200', 'bg-red-500'],
};
export const ServiceStatusBadge = ({ status }) => {
  const [tone, dot] = SERVICE[status] || SERVICE.Operational;
  return <Pill tone={tone} dot={dot}>{status}</Pill>;
};

const HEALTH = {
  healthy: ['bg-emerald-50 text-emerald-700 ring-emerald-200', 'bg-emerald-500', 'Healthy'],
  warning: ['bg-amber-50 text-amber-800 ring-amber-200', 'bg-amber-500', 'Warning'],
  critical: ['bg-red-50 text-red-700 ring-red-200', 'bg-red-500', 'Critical'],
};
export const HealthBadge = ({ health }) => {
  const entry = HEALTH[health];
  if (!entry) return <Pill tone="bg-slate-100 text-slate-600 ring-slate-200">No data</Pill>;
  return <Pill tone={entry[0]} dot={entry[1]}>{entry[2]}</Pill>;
};

const ROLE = {
  ADMIN: 'bg-violet-50 text-violet-700 ring-violet-200',
  ENGINEER: 'bg-blue-50 text-blue-700 ring-blue-200',
  VIEWER: 'bg-slate-100 text-slate-700 ring-slate-200',
};
export const RoleBadge = ({ role }) => <Pill tone={ROLE[role] || ROLE.VIEWER}>{role}</Pill>;

export const AckBadge = ({ acknowledged }) =>
  acknowledged
    ? <Pill tone="bg-slate-100 text-slate-600 ring-slate-200">Acknowledged</Pill>
    : <Pill tone="bg-amber-50 text-amber-800 ring-amber-200" dot="bg-amber-500">Needs attention</Pill>;

export const ActiveBadge = ({ active }) =>
  active
    ? <Pill tone="bg-emerald-50 text-emerald-700 ring-emerald-200" dot="bg-emerald-500">Active</Pill>
    : <Pill tone="bg-slate-100 text-slate-600 ring-slate-200" dot="bg-slate-400">Deactivated</Pill>;
