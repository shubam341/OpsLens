import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Server, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import useFetch from '../hooks/useFetch';
import useListQuery from '../hooks/useListQuery';
import { serviceApi } from '../services/endpoints';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/common/PageHeader';
import { FilterSelect, SearchInput } from '../components/common/Filters';
import { EmptyState, ErrorState, LoadingBlock } from '../components/common/Feedback';
import { ServiceStatusBadge } from '../components/common/Badges';
import Pagination from '../components/common/Pagination';
import { ConfirmDialog, Modal } from '../components/common/Modal';
import ServiceForm from '../components/services/ServiceForm';
import { CATEGORIES, ENVIRONMENTS, SERVICE_STATUSES } from '../utils/constants';
import { errorMessage } from '../utils/format';

export default function ServicesPage() {
  const { isAdmin } = useAuth();
  const { filters, setFilter, setPage, params } = useListQuery({ q: '', status: '', environment: '', category: '' });
  const { data, meta, loading, error, reload } = useFetch(() => serviceApi.list(params), [JSON.stringify(params)]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const openCreate = () => { setEditing(null); setFormError(''); setFormOpen(true); };
  const openEdit = (s) => { setEditing(s); setFormError(''); setFormOpen(true); };

  const save = async (payload) => {
    setFormError('');
    try {
      if (editing) { await serviceApi.update(editing.id, payload); toast.success('Service updated'); }
      else { await serviceApi.create(payload); toast.success('Service created'); }
      setFormOpen(false);
      reload();
    } catch (err) { setFormError(errorMessage(err)); }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try { await serviceApi.remove(deleting.id); toast.success('Service deleted'); setDeleting(null); reload(); }
    catch (err) { toast.error(errorMessage(err)); setDeleting(null); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader title="Services" subtitle="Everything your team operates, with current health and open incidents."
        actions={isAdmin && <button type="button" className="btn-primary" onClick={openCreate}><Plus className="h-4 w-4" /> New service</button>} />

      <div className="card">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 p-3">
          <SearchInput value={filters.q} onChange={(v) => setFilter('q', v)} placeholder="Search by name, identifier or team" label="Search services" />
          <FilterSelect label="Status" value={filters.status} onChange={(v) => setFilter('status', v)} options={SERVICE_STATUSES} />
          <FilterSelect label="Environment" value={filters.environment} onChange={(v) => setFilter('environment', v)} options={ENVIRONMENTS} />
          <FilterSelect label="Category" value={filters.category} onChange={(v) => setFilter('category', v)} options={CATEGORIES} />
        </div>
        {loading && !data ? <LoadingBlock label="Loading services…" /> : error ? <ErrorState message={error} onRetry={reload} /> :
          data.length === 0 ? (
            <EmptyState icon={Server} title="No services found" message={Object.values(filters).some(Boolean) ? 'Try changing or clearing the filters.' : 'Add your first service to start tracking its health.'}
              action={isAdmin && !Object.values(filters).some(Boolean) && <button type="button" className="btn-primary" onClick={openCreate}>New service</button>} />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50"><tr>
                  <th className="th">Service</th><th className="th">Status</th><th className="th">Environment</th><th className="th">Category</th><th className="th">Team</th><th className="th">Open incidents</th>{isAdmin && <th className="th"><span className="sr-only">Actions</span></th>}
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="td"><Link to={`/services/${s.id}`} className="font-medium text-slate-900 hover:text-brand-600">{s.name}</Link><div className="font-mono text-xs text-slate-500">{s.key}</div></td>
                      <td className="td"><ServiceStatusBadge status={s.status} /></td>
                      <td className="td">{s.environment}</td><td className="td">{s.category}</td><td className="td">{s.team}</td>
                      <td className="td tabular-nums">{s.unresolvedIncidents}</td>
                      {isAdmin && (
                        <td className="td"><div className="flex justify-end gap-1">
                          <button type="button" className="btn-ghost !p-1.5" aria-label={`Edit ${s.name}`} onClick={() => openEdit(s)}><Pencil className="h-4 w-4" /></button>
                          <button type="button" className="btn-ghost !p-1.5 text-red-600" aria-label={`Delete ${s.name}`} onClick={() => setDeleting(s)}><Trash2 className="h-4 w-4" /></button>
                        </div></td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        <Pagination meta={meta} onPage={setPage} />
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? `Edit ${editing.name}` : 'New service'} size="max-w-2xl">
        <ServiceForm key={editing?.id || 'new'} service={editing} onSubmit={save} onCancel={() => setFormOpen(false)} serverError={formError} />
      </Modal>
      <ConfirmDialog open={!!deleting} danger busy={busy} title="Delete service" confirmLabel="Delete service" onCancel={() => setDeleting(null)} onConfirm={confirmDelete}
        message={`Delete ${deleting?.name}? Its resolved incident history, alerts and simulated metrics are removed too. Services with unresolved incidents can’t be deleted.`} />
    </div>
  );
}
