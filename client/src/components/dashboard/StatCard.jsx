const TONES = {
  default: 'text-slate-900', green: 'text-emerald-600', amber: 'text-amber-600', red: 'text-red-600', blue: 'text-brand-600',
};

export default function StatCard({ label, value, icon: Icon, tone = 'default', hint }) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{label}</p>
        {Icon && <Icon className={`h-4 w-4 ${TONES[tone]}`} aria-hidden="true" />}
      </div>
      <p className={`mt-2 text-2xl font-semibold tabular-nums ${TONES[tone]}`} data-testid={`stat-${label}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
