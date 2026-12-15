import { useState } from 'react';
import { Trash2, UserCheck, UserX, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import useFetch from '../hooks/useFetch';
import useListQuery from '../hooks/useListQuery';
import { userApi } from '../services/endpoints';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/common/PageHeader';
import { FilterSelect, SearchInput } from '../components/common/Filters';
import { EmptyState, ErrorState, LoadingBlock } from '../components/common/Feedback';
import { ActiveBadge } from '../components/common/Badges';
import Pagination from '../components/common/Pagination';
import { ConfirmDialog } from '../components/common/Modal';
import { ROLES } from '../utils/constants';
import { errorMessage, formatDate } from '../utils/format';

export default function UsersPage() {
  const { user: me } = useAuth();
  const { filters, setFilter, setPage, params } = useListQuery({ q: '', role: '', isActive: '' });
  const { data, meta, loading, error, reload } = useFetch(() => userApi.list(params), [JSON.stringify(params)]);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState('');

  const update = async (u, body, msg) => {
    setBusy(u.id);
    try { await userApi.update(u.id, body); toast.success(msg); reload(); }
    catch (err) { toast.error(errorMessage(err)); reload(); } finally { setBusy(''); }
  };
  const remove = async () => {
    setBusy('delete');
    try { await userApi.remove(deleting.id); toast.success('User deleted'); setDeleting(null); reload(); }
    catch (err) { toast.error(errorMessage(err)); setDeleting(null); } finally { setBusy(''); }
  };

  return (
    <div>
      <PageHeader title="User management" subtitle="Control who can access OpsLens and what they can do." />
      <div className="card">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 p-3">
          <SearchInput value={filters.q} onChange={(v) => setFilter('q', v)} placeholder="Search name or email" label="Search users" />
          <FilterSelect label="Role" value={filters.role} onChange={(v) => setFilter('role', v)} options={ROLES} />
          <FilterSelect label="Account status" allLabel="Any status" value={filters.isActive} onChange={(v) => setFilter('isActive', v)} options={[{ value: 'true', label: 'Active' }, { value: 'false', label: 'Deactivated' }]} />
        </div>
        {loading && !data ? <LoadingBlock label="Loading users…" /> : error ? <ErrorState message={error} onRetry={reload} /> :
          data.length === 0 ? <EmptyState icon={Users} title="No users match your filters" message="Try changing or clearing the filters." /> : (
            <div className="overflow-x-auto"><table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50"><tr><th className="th">User</th><th className="th">Role</th><th className="th">Status</th><th className="th">Joined</th><th className="th">Last login</th><th className="th"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((u) => {
                  const self = u.id === me.id;
                  return (
                    <tr key={u.id}>
                      <td className="td"><div className="font-medium text-slate-900">{u.name}{self && <span className="ml-2 text-xs font-normal text-slate-500">(you)</span>}</div><div className="text-xs text-slate-500">{u.email}</div></td>
                      <td className="td">
                        <select aria-label={`Role for ${u.name}`} className="input w-auto py-1" value={u.role} disabled={self || busy === u.id}
                          onChange={(e) => update(u, { role: e.target.value }, `${u.name} is now ${e.target.value}`)}>
                          {ROLES.map((r) => <option key={r}>{r}</option>)}
                        </select>
                      </td>
                      <td className="td"><ActiveBadge active={u.isActive} /></td>
                      <td className="td">{formatDate(u.createdAt)}</td><td className="td">{u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never'}</td>
                      <td className="td"><div className="flex justify-end gap-1">
                        <button type="button" className="btn-ghost !p-1.5" disabled={self || busy === u.id} aria-label={`${u.isActive ? 'Deactivate' : 'Activate'} ${u.name}`}
                          onClick={() => update(u, { isActive: !u.isActive }, u.isActive ? `${u.name} deactivated` : `${u.name} activated`)}>
                          {u.isActive ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                        </button>
                        <button type="button" className="btn-ghost !p-1.5 text-red-600" disabled={self} aria-label={`Delete ${u.name}`} onClick={() => setDeleting(u)}><Trash2 className="h-4 w-4" /></button>
                      </div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          )}
        <Pagination meta={meta} onPage={setPage} />
      </div>
      <ConfirmDialog open={!!deleting} danger busy={busy === 'delete'} title="Delete user" confirmLabel="Delete user" onCancel={() => setDeleting(null)} onConfirm={remove}
        message={`Delete ${deleting?.name}? Users who created incidents or hold open assignments can’t be deleted; deactivate them instead.`} />
    </div>
  );
}
