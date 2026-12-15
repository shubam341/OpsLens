import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, Bell, CheckCircle2, Server, ServerCrash, ShieldAlert, TriangleAlert } from 'lucide-react';
import useFetch from '../hooks/useFetch';
import { dashboardApi } from '../services/endpoints';
import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/dashboard/StatCard';
import { ChartCard, DonutChart, SeverityBars, TrendLines, shortDay, shortTime } from '../components/dashboard/Charts';
import { EmptyState, ErrorState, LoadingBlock } from '../components/common/Feedback';
import { IncidentStatusBadge, SeverityBadge } from '../components/common/Badges';
import SimulatedBanner from '../components/common/SimulatedBanner';
import { timeAgo } from '../utils/format';

export default function DashboardPage() {
  const summary = useFetch(() => dashboardApi.summary());
  const analytics = useFetch(() => dashboardApi.analytics({ days: 14 }));

  const reloadAll = () => { summary.reload(); analytics.reload(); };

  if (summary.loading && !summary.data) return <><PageHeader title="Dashboard" /><LoadingBlock label="Loading dashboard…" /></>;
  if (summary.error) return <><PageHeader title="Dashboard" /><div className="card"><ErrorState message={summary.error} onRetry={reloadAll} /></div></>;

  const s = summary.data;
  const a = analytics.data;

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" subtitle="Live view of service health, incidents and alerts." />

      <section aria-label="Summary statistics" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Total services" value={s.services.total} icon={Server} tone="blue" />
        <StatCard label="Operational" value={s.services.operational} icon={CheckCircle2} tone="green" />
        <StatCard label="Degraded" value={s.services.degraded} icon={TriangleAlert} tone="amber" />
        <StatCard label="Down" value={s.services.down} icon={ServerCrash} tone="red" />
        <StatCard label="Total incidents" value={s.incidents.total} icon={AlertTriangle} />
        <StatCard label="Open" value={s.incidents.open} icon={ShieldAlert} tone="red" />
        <StatCard label="Investigating" value={s.incidents.investigating} icon={Activity} tone="blue" />
        <StatCard label="Resolved" value={s.incidents.resolved} icon={CheckCircle2} tone="green" />
        <StatCard label="Critical incidents" value={s.incidents.critical} icon={ShieldAlert} tone="red" hint="Unresolved only" />
        <StatCard label="Unacknowledged alerts" value={s.alerts.unacknowledged} icon={Bell} tone="amber" />
      </section>

      {analytics.error ? (
        <div className="card"><ErrorState message={analytics.error} onRetry={analytics.reload} /></div>
      ) : !a ? (
        <LoadingBlock label="Loading charts…" />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <ChartCard title="Incidents by status"><DonutChart data={a.incidentsByStatus} /></ChartCard>
            <ChartCard title="Incidents by severity"><SeverityBars data={a.incidentsBySeverity} /></ChartCard>
            <ChartCard title="Service health"><DonutChart data={a.serviceHealth} /></ChartCard>
          </div>
          <ChartCard title="Incident trend" subtitle={`Created vs resolved, last ${a.days} days`}>
            <TrendLines data={a.incidentTrend} xKey="date" formatX={shortDay} lines={[{ key: 'created', name: 'Created', color: '#ef4444' }, { key: 'resolved', name: 'Resolved', color: '#10b981' }]} />
          </ChartCard>
          <div className="space-y-2">
            <SimulatedBanner />
            <div className="grid gap-4 lg:grid-cols-3">
              <ChartCard title="CPU utilization" subtitle="Average across services, 24h"><TrendLines data={a.metricTrends} xKey="timestamp" formatX={shortTime} unit="%" lines={[{ key: 'cpu', name: 'CPU %', color: '#2f6df6' }]} /></ChartCard>
              <ChartCard title="Memory utilization" subtitle="Average across services, 24h"><TrendLines data={a.metricTrends} xKey="timestamp" formatX={shortTime} unit="%" lines={[{ key: 'memory', name: 'Memory %', color: '#8b5cf6' }]} /></ChartCard>
              <ChartCard title="Response time" subtitle="Average across services, 24h"><TrendLines data={a.metricTrends} xKey="timestamp" formatX={shortTime} unit="ms" lines={[{ key: 'responseTime', name: 'Response ms', color: '#f59e0b' }]} /></ChartCard>
            </div>
          </div>
        </>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3"><h2 className="text-sm font-semibold">Recent incidents</h2><Link to="/incidents" className="text-sm text-brand-600 hover:underline">View all</Link></div>
          {s.recentIncidents.length === 0 ? <EmptyState title="No incidents yet" message="Incidents will show up here as they’re reported." /> : (
            <ul className="divide-y divide-slate-100">
              {s.recentIncidents.map((i) => (
                <li key={i.id} className="px-4 py-3">
                  <Link to={`/incidents/${i.id}`} className="block hover:bg-slate-50">
                    <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium text-slate-900">{i.title}</span><SeverityBadge severity={i.severity} /></div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500"><span className="font-mono">{i.incidentId}</span><span>{i.service?.name}</span><IncidentStatusBadge status={i.status} /><span>{timeAgo(i.createdAt)}</span></div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3"><h2 className="text-sm font-semibold">Recent alerts</h2><Link to="/alerts" className="text-sm text-brand-600 hover:underline">View all</Link></div>
          {s.recentAlerts.length === 0 ? <EmptyState title="No alerts" message="Alerts appear when monitoring thresholds are exceeded." /> : (
            <ul className="divide-y divide-slate-100">
              {s.recentAlerts.map((al) => (
                <li key={al.id} className="px-4 py-3">
                  <Link to={`/alerts/${al.id}`} className="block hover:bg-slate-50">
                    <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium text-slate-900">{al.title}</span><SeverityBadge severity={al.severity} /></div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500"><span className="font-mono">{al.alertId}</span><span>{al.service?.name}</span><span>{al.acknowledged ? 'Acknowledged' : 'Unacknowledged'}</span><span>{timeAgo(al.createdAt)}</span></div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3"><h2 className="text-sm font-semibold">Recent activity</h2><Link to="/activity" className="text-sm text-brand-600 hover:underline">View all</Link></div>
        {s.recentActivity.length === 0 ? <EmptyState title="No activity yet" /> : (
          <ul className="divide-y divide-slate-100">
            {s.recentActivity.map((l) => (
              <li key={l.id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm"><span className="text-slate-700">{l.description}</span><span className="shrink-0 text-xs text-slate-500">{timeAgo(l.createdAt)}</span></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
