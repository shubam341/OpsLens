import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Link2, Plus, Unlink } from 'lucide-react';
import toast from 'react-hot-toast';
import useFetch from '../hooks/useFetch';
import { alertApi, incidentApi } from '../services/endpoints';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/common/PageHeader';
import { ErrorState, LoadingBlock } from '../components/common/Feedback';
import { AckBadge, IncidentStatusBadge, SeverityBadge } from '../components/common/Badges';
import SimulatedBanner from '../components/common/SimulatedBanner';
import { errorMessage, formatDateTime } from '../utils/format';

const Fact = ({ label, children }) => (<div><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-0.5 text-sm text-slate-900">{children ?? '—'}</dd></div>);

export default function AlertDetailPage() {
  const { id } = useParams();
  const { canOperate } = useAuth();
  const { data: a, loading, error, reload } = useFetch(() => alertApi.get(id), [id]);
  const candidates = useFetch(async () => {
    const full = await alertApi.get(id);
    const res = await incidentApi.list({ service: full.data.service?.id, limit: 50 });
    return { data: res.data.filter((i) => i.status !== 'Resolved') };
  }, [id]);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState('');

  if (loading && !a) return <LoadingBlock label="Loading alert…" />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;

  const act = async (key, fn, msg) => {
    setBusy(key);
    try { await fn(); toast.success(msg); setPick(''); await reload(); candidates.reload(); }
    catch (err) { toast.error(errorMessage(err)); } finally { setBusy(''); }
  };

  const params = new URLSearchParams({
    alert: a.id, service: a.service?.id || '', severity: a.severity, title: a.title, description: a.description || '',
  }).toString();

  return (
    <div className="space-y-6">
      <PageHeader title={a.title} subtitle={<span className="inline-flex items-center gap-2"><span className="font-mono">{a.alertId}</span><SeverityBadge severity={a.severity} /><AckBadge acknowledged={a.acknowledged} /></span>}
        breadcrumbs={[{ label: 'Alerts', to: '/alerts' }, { label: a.alertId }]}
        actions={canOperate && !a.acknowledged && <button type="button" className="btn-primary" disabled={busy === 'ack'} onClick={() => act('ack', () => alertApi.acknowledge(a.id), 'Alert acknowledged')}><Check className="h-4 w-4" /> Acknowledge</button>} />
      {a.source === 'SIMULATED_MONITORING' && <SimulatedBanner />}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-2 text-sm font-semibold text-slate-900">Details</h2>
          <p className="text-sm text-slate-700">{a.description || 'No description.'}</p>
          <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <Fact label="Service">{a.service ? <Link to={`/services/${a.service.id}`} className="text-brand-600 hover:underline">{a.service.name}</Link> : null}</Fact>
            <Fact label="Metric">{a.metric}</Fact>
            <Fact label="Value / threshold">{a.value != null ? `${a.value} / ${a.threshold}` : null}</Fact>
            <Fact label="Raised">{formatDateTime(a.createdAt)}</Fact>
            <Fact label="Acknowledged by">{a.acknowledgedBy?.name}</Fact>
            <Fact label="Acknowledged at">{a.acknowledgedAt ? formatDateTime(a.acknowledgedAt) : null}</Fact>
          </dl>
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Related incident</h2>
          {a.incident ? (
            <div>
              <Link to={`/incidents/${a.incident.id}`} className="text-sm font-medium text-brand-600 hover:underline">{a.incident.incidentId}: {a.incident.title}</Link>
              <div className="mt-2 flex gap-2"><SeverityBadge severity={a.incident.severity} /><IncidentStatusBadge status={a.incident.status} /></div>
              {canOperate && <button type="button" className="btn-secondary mt-4" disabled={busy === 'unlink'} onClick={() => act('unlink', () => alertApi.linkIncident(a.id, null), 'Incident unlinked')}><Unlink className="h-4 w-4" /> Unlink</button>}
            </div>
          ) : canOperate ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">Not linked to an incident.</p>
              <Link to={`/incidents/new?${params}`} className="btn-primary w-full"><Plus className="h-4 w-4" /> Create incident from alert</Link>
              {(candidates.data || []).length > 0 && (
                <div className="border-t border-slate-100 pt-3">
                  <label htmlFor="link-inc" className="label">Or link an open incident on this service</label>
                  <div className="flex gap-2">
                    <select id="link-inc" className="input" value={pick} onChange={(e) => setPick(e.target.value)}>
                      <option value="">Select…</option>
                      {candidates.data.map((i) => <option key={i.id} value={i.id}>{i.incidentId}: {i.title}</option>)}
                    </select>
                    <button type="button" className="btn-secondary" disabled={!pick || busy === 'link'} onClick={() => act('link', () => alertApi.linkIncident(a.id, pick), 'Alert linked')}><Link2 className="h-4 w-4" /> Link</button>
                  </div>
                </div>
              )}
            </div>
          ) : <p className="text-sm text-slate-500">Not linked to an incident.</p>}
        </section>
      </div>
    </div>
  );
}
