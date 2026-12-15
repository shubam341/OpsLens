import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Pencil, RotateCcw, Search, Trash2, Undo2 } from 'lucide-react';
import toast from 'react-hot-toast';
import useFetch from '../hooks/useFetch';
import { incidentApi, userApi } from '../services/endpoints';
import PageHeader from '../components/common/PageHeader';
import { ErrorState, LoadingBlock, Notice, Spinner } from '../components/common/Feedback';
import { IncidentStatusBadge, SeverityBadge, ServiceStatusBadge } from '../components/common/Badges';
import { ConfirmDialog } from '../components/common/Modal';
import IncidentTimeline from '../components/incidents/IncidentTimeline';
import ResolveModal from '../components/incidents/ResolveModal';
import { STATUS_TRANSITIONS } from '../utils/constants';
import { errorMessage, formatDateTime } from '../utils/format';

const Fact = ({ label, children }) => (<div><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-0.5 text-sm text-slate-900">{children || '—'}</dd></div>);

export default function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: inc, loading, error, reload } = useFetch(() => incidentApi.get(id), [id]);
  const assignable = useFetch(() => userApi.assignable().catch(() => ({ data: [] })), []);

  const [assignee, setAssignee] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [resolveOpen, setResolveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => { if (inc) setAssignee(inc.assignedTo?.id || ''); }, [inc]);

  if (loading && !inc) return <LoadingBlock label="Loading incident…" />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;

  const perms = inc.permissions;
  const run = async (key, fn, okMsg) => {
    setBusy(key);
    try { await fn(); if (okMsg) toast.success(okMsg); await reload(); return true; }
    catch (err) { toast.error(errorMessage(err)); return false; }
    finally { setBusy(''); }
  };

  const assign = () => run('assign', () => incidentApi.assign(id, assignee || null), assignee ? 'Engineer assigned' : 'Incident unassigned');
  const changeStatus = (status) => run(`status-${status}`, () => incidentApi.changeStatus(id, { status }), `Status changed to ${status}`);
  const resolve = async (resolutionNotes) => {
    try { await incidentApi.changeStatus(id, { status: 'Resolved', resolutionNotes }); toast.success('Incident resolved'); setResolveOpen(false); await reload(); }
    catch (err) { throw new Error(errorMessage(err)); }
  };
  const addNote = async (e) => {
    e.preventDefault();
    if (note.trim().length < 2) { toast.error('Write a note first'); return; }
    if (await run('note', () => incidentApi.addNote(id, note.trim()), 'Note added')) setNote('');
  };
  const remove = async () => {
    setBusy('delete');
    try { await incidentApi.remove(id); toast.success('Incident deleted'); navigate('/incidents'); }
    catch (err) { toast.error(errorMessage(err)); setDeleteOpen(false); }
    finally { setBusy(''); }
  };

  const nextStatuses = STATUS_TRANSITIONS[inc.status] || [];
  const statusButton = (next) => {
    if (next === 'Resolved') return <button key={next} type="button" className="btn-primary" onClick={() => setResolveOpen(true)}><CheckCircle2 className="h-4 w-4" /> Resolve…</button>;
    if (inc.status === 'Resolved') return <button key={next} type="button" className="btn-secondary" disabled={!!busy} onClick={() => changeStatus(next)}><RotateCcw className="h-4 w-4" /> Reopen for investigation</button>;
    if (next === 'Investigating') return <button key={next} type="button" className="btn-primary" disabled={!!busy} onClick={() => changeStatus(next)}><Search className="h-4 w-4" /> Start investigating</button>;
    return <button key={next} type="button" className="btn-secondary" disabled={!!busy} onClick={() => changeStatus(next)}><Undo2 className="h-4 w-4" /> Move back to Open</button>;
  };

  return (
    <div className="space-y-6">
      <PageHeader title={inc.title}
        subtitle={<span className="inline-flex flex-wrap items-center gap-2"><span className="font-mono">{inc.incidentId}</span><SeverityBadge severity={inc.severity} /><IncidentStatusBadge status={inc.status} /></span>}
        breadcrumbs={[{ label: 'Incidents', to: '/incidents' }, { label: inc.incidentId }]}
        actions={<>
          {perms.canEdit && <Link to={`/incidents/${id}/edit`} className="btn-secondary"><Pencil className="h-4 w-4" /> Edit</Link>}
          {perms.canDelete && <button type="button" className="btn-danger" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /> Delete</button>}
        </>} />

      {!perms.canChangeStatus && <Notice tone="blue">You have read-only access to this incident. Only administrators, the assigned engineer or the creator can modify it.</Notice>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card p-5">
            <h2 className="mb-2 text-sm font-semibold text-slate-900">Description</h2>
            <p className="whitespace-pre-wrap text-sm text-slate-700">{inc.description}</p>
            <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
              <Fact label="Affected service">{inc.service ? <span className="flex items-center gap-2"><Link to={`/services/${inc.service.id}`} className="text-brand-600 hover:underline">{inc.service.name}</Link><ServiceStatusBadge status={inc.service.status} /></span> : 'Service removed'}</Fact>
              <Fact label="Created by">{inc.createdBy?.name}</Fact>
              <Fact label="Created">{formatDateTime(inc.createdAt)}</Fact>
              <Fact label="Last updated">{formatDateTime(inc.updatedAt)}</Fact>
              <Fact label="Resolved">{inc.resolvedAt ? `${formatDateTime(inc.resolvedAt)} by ${inc.resolvedBy?.name || 'unknown'}` : null}</Fact>
            </dl>
          </section>

          {inc.status === 'Resolved' && (
            <section className="card border-emerald-200 bg-emerald-50/50 p-5">
              <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-800"><CheckCircle2 className="h-4 w-4" /> Resolution</h2>
              <p className="whitespace-pre-wrap text-sm text-slate-800">{inc.resolutionNotes}</p>
            </section>
          )}

          <section className="card p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Investigation notes</h2>
            {perms.canAddNotes && (
              <form onSubmit={addNote} className="mb-4">
                <label htmlFor="note" className="sr-only">New investigation note</label>
                <textarea id="note" rows={3} className="input" placeholder="Record what you checked, found or changed…" value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="mt-2 flex justify-end"><button type="submit" className="btn-primary" disabled={busy === 'note'}>{busy === 'note' && <Spinner className="h-4 w-4" />} Add note</button></div>
              </form>
            )}
            {inc.notes.length === 0 ? <p className="text-sm text-slate-500">No notes yet.</p> : (
              <ul className="space-y-3">
                {[...inc.notes].reverse().map((n) => (
                  <li key={n.id} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <p className="whitespace-pre-wrap text-sm text-slate-800">{n.content}</p>
                    <p className="mt-1 text-xs text-slate-500">{n.author?.name} · {formatDateTime(n.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          {perms.canChangeStatus && (
            <section className="card p-5">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">Workflow</h2>
              <div className="flex flex-col gap-2 [&>button]:w-full">{nextStatuses.map(statusButton)}</div>
            </section>
          )}
          <section className="card p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Assignment</h2>
            <p className="mb-2 text-sm text-slate-600">Currently: <strong>{inc.assignedTo?.name || 'Unassigned'}</strong></p>
            {perms.canAssign && (
              <div className="flex gap-2">
                <label htmlFor="assignee" className="sr-only">Assign engineer</label>
                <select id="assignee" className="input" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                  <option value="">Unassigned</option>
                  {(assignable.data || []).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
                <button type="button" className="btn-secondary" disabled={busy === 'assign' || assignee === (inc.assignedTo?.id || '')} onClick={assign}>Assign</button>
              </div>
            )}
          </section>
          {inc.linkedAlerts?.length > 0 && (
            <section className="card p-5">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">Linked alerts</h2>
              <ul className="space-y-2">{inc.linkedAlerts.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 text-sm"><Link to={`/alerts/${a.id}`} className="truncate text-brand-600 hover:underline">{a.alertId}: {a.title}</Link><SeverityBadge severity={a.severity} /></li>
              ))}</ul>
            </section>
          )}
          <section className="card p-5">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">Timeline</h2>
            <IncidentTimeline events={inc.timeline} />
          </section>
        </div>
      </div>

      <ResolveModal open={resolveOpen} onClose={() => setResolveOpen(false)} onResolve={resolve} />
      <ConfirmDialog open={deleteOpen} danger busy={busy === 'delete'} title="Delete incident" confirmLabel="Delete incident" onCancel={() => setDeleteOpen(false)} onConfirm={remove}
        message={`Permanently delete ${inc.incidentId}? Its notes and timeline are lost and linked alerts are unlinked.`} />
    </div>
  );
}
