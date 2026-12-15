import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export const COLORS = {
  Critical: '#dc2626', High: '#f97316', Medium: '#f59e0b', Low: '#94a3b8',
  Open: '#ef4444', Investigating: '#2f6df6', Resolved: '#10b981',
  Operational: '#10b981', Degraded: '#f59e0b', Down: '#ef4444',
};

const axis = { fontSize: 12, fill: '#64748b' };
const tooltip = { contentStyle: { fontSize: 12, borderRadius: 6, border: '1px solid #e2e8f0' } };

export const ChartCard = ({ title, subtitle, children, right }) => (
  <section className="card p-4">
    <div className="mb-3 flex items-start justify-between gap-2">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>
      {right}
    </div>
    {children}
  </section>
);

export function DonutChart({ data, height = 220 }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) return <p className="py-16 text-center text-sm text-slate-500">No data yet</p>;
  return (
    <div style={{ height }} role="img" aria-label={`Distribution: ${data.map((d) => `${d.name} ${d.value}`).join(', ')}`}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={data.filter((d) => d.value > 0)} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
            {data.filter((d) => d.value > 0).map((d) => <Cell key={d.name} fill={COLORS[d.name] || '#94a3b8'} />)}
          </Pie>
          <Tooltip {...tooltip} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SeverityBars({ data, height = 220 }) {
  return (
    <div style={{ height }} role="img" aria-label="Incidents by severity">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="name" tick={axis} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} />
          <Tooltip {...tooltip} cursor={{ fill: '#f1f5f9' }} />
          <Bar dataKey="value" name="Incidents" radius={[4, 4, 0, 0]}>
            {data.map((d) => <Cell key={d.name} fill={COLORS[d.name]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrendLines({ data, xKey, lines, height = 220, unit = '', formatX }) {
  if (!data || data.length === 0) return <p className="py-16 text-center text-sm text-slate-500">No data yet</p>;
  return (
    <div style={{ height }} role="img" aria-label="Trend chart">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ left: -12, right: 8, top: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} tickFormatter={formatX} minTickGap={24} />
          <YAxis tick={axis} tickLine={false} axisLine={false} unit={unit} allowDecimals={false} />
          <Tooltip {...tooltip} labelFormatter={formatX} />
          {lines.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />}
          {lines.map((l) => <Line key={l.key} type="monotone" dataKey={l.key} name={l.name} stroke={l.color} strokeWidth={2} dot={false} />)}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export const shortDay = (v) => (v ? new Date(`${v}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '');
export const shortTime = (v) => (v ? new Date(v).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '');
