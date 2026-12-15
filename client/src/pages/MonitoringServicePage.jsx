import { useState } from 'react';
import { useParams } from 'react-router-dom';
import useFetch from '../hooks/useFetch';
import { monitoringApi } from '../services/endpoints';
import PageHeader from '../components/common/PageHeader';
import { ErrorState, LoadingBlock } from '../components/common/Feedback';
import { HealthBadge, ServiceStatusBadge } from '../components/common/Badges';
import SimulatedBanner from '../components/common/SimulatedBanner';
import { ChartCard, TrendLines, shortTime } from '../components/dashboard/Charts';
import { SimulationControls } from './MonitoringPage';
import { formatDateTime } from '../utils/format';

const Stat = ({ label, value, unit }) => (<div className="card p-4"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{value == null ? '—' : `${value}${unit}`}</p></div>);

export default function MonitoringServicePage() {
  const { serviceId } = useParams();
  const [hours, setHours] = useState(24);
  const { data, loading, error, reload } = useFetch(() => monitoringApi.service(serviceId, { hours }), [serviceId, hours]);

  if (loading && !data) return <LoadingBlock label="Loading monitoring data…" />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  const { service, latest, stats, history } = data;
  const th = service.thresholds;

  return (
    <div className="space-y-4">
      <PageHeader title={`${service.name} monitoring`} subtitle={<span className="inline-flex items-center gap-2"><ServiceStatusBadge status={service.status} /><HealthBadge health={latest?.health} /></span>}
        breadcrumbs={[{ label: 'Monitoring', to: '/monitoring' }, { label: service.name }]}
        actions={<select aria-label="Time range" className="input w-auto" value={hours} onChange={(e) => setHours(Number(e.target.value))}><option value={6}>Last 6 hours</option><option value={24}>Last 24 hours</option><option value={72}>Last 3 days</option><option value={168}>Last 7 days</option></select>} />
      <SimulatedBanner />
      <SimulationControls serviceId={serviceId} onDone={reload} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Avg CPU" value={stats.cpu} unit="%" /><Stat label="Avg memory" value={stats.memory} unit="%" />
        <Stat label="Avg response time" value={stats.responseTime} unit=" ms" /><Stat label="Avg uptime" value={stats.uptime} unit="%" />
      </div>
      {history.length === 0 ? <div className="card p-10 text-center text-sm text-slate-500">No simulated readings in this period. Run a simulation above.</div> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard title="CPU utilization" subtitle={`Warning ${th.cpu.warning}% · Critical ${th.cpu.critical}%`}><TrendLines data={history} xKey="timestamp" formatX={shortTime} unit="%" lines={[{ key: 'cpu', name: 'CPU %', color: '#2f6df6' }]} /></ChartCard>
          <ChartCard title="Memory utilization" subtitle={`Warning ${th.memory.warning}% · Critical ${th.memory.critical}%`}><TrendLines data={history} xKey="timestamp" formatX={shortTime} unit="%" lines={[{ key: 'memory', name: 'Memory %', color: '#8b5cf6' }]} /></ChartCard>
          <ChartCard title="Response time" subtitle={`Warning ${th.responseTime.warning} ms · Critical ${th.responseTime.critical} ms`}><TrendLines data={history} xKey="timestamp" formatX={shortTime} unit="ms" lines={[{ key: 'responseTime', name: 'Response ms', color: '#f59e0b' }]} /></ChartCard>
          <ChartCard title="Uptime" subtitle="Per reading"><TrendLines data={history} xKey="timestamp" formatX={shortTime} unit="%" lines={[{ key: 'uptime', name: 'Uptime %', color: '#10b981' }]} /></ChartCard>
        </div>
      )}
      {history.length > 0 && (
        <section className="card"><div className="border-b border-slate-200 px-4 py-3"><h2 className="text-sm font-semibold">Latest readings</h2></div>
          <div className="overflow-x-auto"><table className="min-w-full divide-y divide-slate-200"><thead className="bg-slate-50"><tr><th className="th">Time</th><th className="th">CPU</th><th className="th">Memory</th><th className="th">Response</th><th className="th">Uptime</th><th className="th">Health</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{[...history].reverse().slice(0, 10).map((m) => (
              <tr key={m.id}><td className="td">{formatDateTime(m.timestamp)}</td><td className="td tabular-nums">{m.cpu}%</td><td className="td tabular-nums">{m.memory}%</td><td className="td tabular-nums">{m.responseTime} ms</td><td className="td tabular-nums">{m.uptime}%</td><td className="td"><HealthBadge health={m.health} /></td></tr>
            ))}</tbody></table></div></section>
      )}
    </div>
  );
}
