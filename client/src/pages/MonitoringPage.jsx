import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import toast from 'react-hot-toast';
import useFetch from '../hooks/useFetch';
import { monitoringApi } from '../services/endpoints';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/common/PageHeader';
import { ErrorState, LoadingBlock, EmptyState, Spinner } from '../components/common/Feedback';
import { HealthBadge, ServiceStatusBadge } from '../components/common/Badges';
import SimulatedBanner from '../components/common/SimulatedBanner';
import { ChartCard, TrendLines, shortTime } from '../components/dashboard/Charts';
import { errorMessage } from '../utils/format';

export const SimulationControls = ({ serviceId, onDone }) => {
  const { canOperate } = useAuth();
  const [scenario, setScenario] = useState('mixed');
  const [count, setCount] = useState(6);
  const [sync, setSync] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!canOperate) return null;

  const run = async () => {
    setBusy(true);
    try {
      const res = await monitoringApi.simulate({ ...(serviceId ? { serviceId } : {}), scenario, count: Number(count), updateServiceStatus: sync });
      toast.success(`Generated ${res.data.metricsCreated} simulated readings, ${res.data.alertsCreated} new alert(s)`);
      onDone();
    } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <div className="card flex flex-wrap items-end gap-3 p-4" aria-label="Simulation controls">
      <div><label htmlFor="scenario" className="label">Scenario</label>
        <select id="scenario" className="input" value={scenario} onChange={(e) => setScenario(e.target.value)}>
          <option value="mixed">Mixed (occasional spikes)</option><option value="normal">Normal load</option><option value="stress">High load</option><option value="outage">Outage</option>
        </select></div>
      <div><label htmlFor="count" className="label">Readings per service</label>
        <input id="count" type="number" min="1" max="24" className="input w-28" value={count} onChange={(e) => setCount(e.target.value)} /></div>
      <label className="flex items-center gap-2 pb-2 text-sm text-slate-700"><input type="checkbox" checked={sync} onChange={(e) => setSync(e.target.checked)} /> Update service status from health</label>
      <button type="button" className="btn-primary" disabled={busy} onClick={run}>{busy ? <Spinner className="h-4 w-4" /> : <Play className="h-4 w-4" />} Run simulation</button>
    </div>
  );
};

const Metric = ({ label, value, unit }) => (<div><dt className="text-xs text-slate-500">{label}</dt><dd className="text-sm font-medium tabular-nums text-slate-900">{value == null ? '—' : `${value}${unit}`}</dd></div>);

export default function MonitoringPage() {
  const { data, loading, error, reload } = useFetch(() => monitoringApi.overview({ hours: 24 }), []);
  return (
    <div className="space-y-4">
      <PageHeader title="Monitoring" subtitle="Health and resource usage across services, last 24 hours." />
      <SimulatedBanner />
      <SimulationControls onDone={reload} />
      {loading && !data ? <LoadingBlock label="Loading monitoring data…" /> : error ? <div className="card"><ErrorState message={error} onRetry={reload} /></div> : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <ChartCard title="CPU utilization" subtitle="Average across services"><TrendLines data={data.series} xKey="timestamp" formatX={shortTime} unit="%" lines={[{ key: 'cpu', name: 'CPU %', color: '#2f6df6' }]} /></ChartCard>
            <ChartCard title="Memory utilization" subtitle="Average across services"><TrendLines data={data.series} xKey="timestamp" formatX={shortTime} unit="%" lines={[{ key: 'memory', name: 'Memory %', color: '#8b5cf6' }]} /></ChartCard>
            <ChartCard title="Response time" subtitle="Average across services"><TrendLines data={data.series} xKey="timestamp" formatX={shortTime} unit="ms" lines={[{ key: 'responseTime', name: 'Response ms', color: '#f59e0b' }]} /></ChartCard>
          </div>
          {data.services.length === 0 ? <div className="card"><EmptyState title="No services" message="Create a service first, then run a simulation." /></div> : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {data.services.map(({ service, latest, average }) => (
                <Link key={service.id} to={`/monitoring/${service.id}`} className="card block p-4 transition-shadow hover:shadow-md">
                  <div className="flex items-start justify-between gap-2">
                    <div><h3 className="font-medium text-slate-900">{service.name}</h3><p className="text-xs text-slate-500">{service.environment}</p></div>
                    <div className="flex flex-col items-end gap-1"><ServiceStatusBadge status={service.status} /><HealthBadge health={latest?.health} /></div>
                  </div>
                  {latest ? (
                    <dl className="mt-4 grid grid-cols-4 gap-2">
                      <Metric label="CPU" value={latest.cpu} unit="%" /><Metric label="Memory" value={latest.memory} unit="%" />
                      <Metric label="Latency" value={latest.responseTime} unit="ms" /><Metric label="Uptime" value={average?.uptime} unit="%" />
                    </dl>
                  ) : <p className="mt-4 text-sm text-slate-500">No readings yet.</p>}
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
