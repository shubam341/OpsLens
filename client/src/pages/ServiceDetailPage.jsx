import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Activity, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import useFetch from '../hooks/useFetch';
import { serviceApi } from '../services/endpoints';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/common/PageHeader';
import { ErrorState, LoadingBlock, EmptyState } from '../components/common/Feedback';
import { HealthBadge, IncidentStatusBadge, ServiceStatusBadge, SeverityBadge } from '../components/common/Badges';
import { ConfirmDialog, Modal } from '../components/common/Modal';
import ServiceForm from '../components/services/ServiceForm';
import SimulatedBanner from '../components/common/SimulatedBanner';
import { errorMessage, formatDate, formatDateTime } from '../utils/format';

const Fact = ({ label, children }) => (<div><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-0.5 text-sm text-slate-900">{children || '—'}</dd></div>);

export default function ServiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin, canOperate } = useAuth();
  const { data: s, loading, error, reload } = useFetch(() => serviceApi.get(id), [id]);
  const [editOpen, setEditOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading && !s) return <LoadingBlock label="Loading service…" />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;

  const save = async (payload) => {
    setFormError('');
    try { await serviceApi.update(id, payload); toast.success('Service updated'); setEditOpen(false); reload(); }
    catch (err) { setFormError(errorMessage(err)); }
  };
  const remove = async () => {
    setBusy(true);
    try { await serviceApi.remove(id); toast.success('Service deleted'); navigate('/services'); }
    catch (err) { toast.error(errorMessage(err)); setConfirmDelete(false); }
    finally { setBusy(false); }
  };

  const h = s.health;
  const m = s.latestMetric;
  return (
    <div className="space-y-6">
      <PageHeader title={s.name} subtitle={s.description || 'No description provided.'}
        breadcrumbs={[{ label: 'Services', to: '/services' }, { label: s.name }]}
        actions={<>
          <Link to={`/monitoring/${s.id}`} className="btn-secondary"><Activity className="h-4 w-4" /> Monitoring</Link>
          {canOperate && <Link to={`/incidents/new?service=${s.id}`} className="btn-secondary"><Plus className="h-4 w-4" /> Report incident</Link>}
          {isAdmin && <button type="button" className="btn-secondary" onClick={() => { setFormError(''); setEditOpen(true); }}><Pencil className="h-4 w-4" /> Edit</button>}
          {isAdmin && <button type="button" className="btn-danger" onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" /> Delete</button>}
        </>} />

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">Details</h2>
          <dl className="grid gap-4 sm:grid-cols-3">
            <Fact label="Status"><ServiceStatusBadge status={s.status} /></Fact>
            <Fact label="Environment">{s.environment}</Fact>
            <Fact label="Category">{s.category}</Fact>
            <Fact label="Identifier"><span className="font-mono text-xs">{s.key}</span></Fact>
            <Fact label="Owner team">{s.team}</Fact>
            <Fact label="Created">{formatDate(s.createdAt)}</Fact>
            <Fact label="Endpoint">{s.endpointUrl && <a href={s.endpointUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 break-all text-brand-600 hover:underline">{s.endpointUrl}<ExternalLink className="h-3 w-3 shrink-0" /></a>}</Fact>
            <Fact label="Updated">{formatDateTime(s.updatedAt)}</Fact>
            <Fact label="Created by">{s.createdBy?.name}</Fact>
          </dl>
        </section>
        <section className="card p-5">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold text-slate-900">Health overview</h2><SimulatedBanner compact /></div>
          <dl className="grid grid-cols-2 gap-4">
            <Fact label="Monitoring health"><HealthBadge health={h.monitoringHealth} /></Fact>
            <Fact label="Open incidents"><span className="tabular-nums">{h.openIncidents}</span></Fact>
            <Fact label="Investigating"><span className="tabular-nums">{h.investigatingIncidents}</span></Fact>
            <Fact label="Resolved"><span className="tabular-nums">{h.resolvedIncidents}</span></Fact>
            {m && <><Fact label="CPU">{m.cpu}%</Fact><Fact label="Memory">{m.memory}%</Fact><Fact label="Response">{m.responseTime} ms</Fact><Fact label="Uptime">{m.uptime}%</Fact></>}
          </dl>
          {!m && <p className="mt-4 text-sm text-slate-500">No monitoring readings yet. Run a simulation from the Monitoring page.</p>}
        </section>
      </div>

      <section className="card">
        <div className="border-b border-slate-200 px-4 py-3"><h2 className="text-sm font-semibold">Associated incidents</h2></div>
        {s.incidents.length === 0 ? <EmptyState title="No incidents for this service" message="This service has a clean record." /> : (
          <div className="overflow-x-auto"><table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50"><tr><th className="th">ID</th><th className="th">Title</th><th className="th">Severity</th><th className="th">Status</th><th className="th">Assignee</th><th className="th">Created</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {s.incidents.map((i) => (
                <tr key={i.id} className="hover:bg-slate-50">
                  <td className="td font-mono text-xs">{i.incidentId}</td>
                  <td className="td"><Link to={`/incidents/${i.id}`} className="font-medium text-slate-900 hover:text-brand-600">{i.title}</Link></td>
                  <td className="td"><SeverityBadge severity={i.severity} /></td><td className="td"><IncidentStatusBadge status={i.status} /></td>
                  <td className="td">{i.assignedTo?.name || <span className="text-slate-400">Unassigned</span>}</td><td className="td">{formatDateTime(i.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title={`Edit ${s.name}`} size="max-w-2xl">
        <ServiceForm service={s} onSubmit={save} onCancel={() => setEditOpen(false)} serverError={formError} />
      </Modal>
      <ConfirmDialog open={confirmDelete} danger busy={busy} title="Delete service" confirmLabel="Delete service" onCancel={() => setConfirmDelete(false)} onConfirm={remove}
        message={`Delete ${s.name}? Its resolved incident history, alerts and simulated metrics are removed too. This can’t be undone.`} />
    </div>
  );
}
