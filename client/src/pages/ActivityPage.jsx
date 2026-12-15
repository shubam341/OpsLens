import { ClipboardList } from 'lucide-react';
import useFetch from '../hooks/useFetch';
import useListQuery from '../hooks/useListQuery';
import { activityApi } from '../services/endpoints';
import PageHeader from '../components/common/PageHeader';
import { FilterSelect, SearchInput } from '../components/common/Filters';
import { EmptyState, ErrorState, LoadingBlock } from '../components/common/Feedback';
import { RoleBadge } from '../components/common/Badges';
import Pagination from '../components/common/Pagination';
import { RESOURCE_TYPES } from '../utils/constants';
import { formatDateTime } from '../utils/format';

export default function ActivityPage() {
  const { filters, setFilter, setPage, params } = useListQuery({ q: '', resourceType: '', action: '', from: '', to: '' }, { limit: 15 });
  const apiParams = { ...params, from: params.from ? new Date(params.from).toISOString() : '', to: params.to ? new Date(`${params.to}T23:59:59`).toISOString() : '' };
  const { data, meta, loading, error, reload } = useFetch(() => activityApi.list(apiParams), [JSON.stringify(apiParams)]);
  const filtered = ['q', 'resourceType', 'action', 'from', 'to'].some((k) => filters[k]);

  return (
    <div>
      <PageHeader title="Activity logs" subtitle="An audit trail of who did what across OpsLens." />
      <div className="card">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
          <SearchInput value={filters.q} onChange={(v) => setFilter('q', v)} placeholder="Search descriptions" label="Search activity" />
          <FilterSelect label="Resource" value={filters.resourceType} onChange={(v) => setFilter('resourceType', v)} options={RESOURCE_TYPES} />
          <FilterSelect label="Action" value={filters.action} onChange={(v) => setFilter('action', v)} options={meta?.actions || []} />
          <input type="date" aria-label="From date" className="input w-auto" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} />
          <input type="date" aria-label="To date" className="input w-auto" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} />
        </div>
        {loading && !data ? <LoadingBlock label="Loading activity…" /> : error ? <ErrorState message={error} onRetry={reload} /> :
          data.length === 0 ? <EmptyState icon={ClipboardList} title={filtered ? 'No activity matches your filters' : 'No activity yet'} message={filtered ? 'Try widening the date range or clearing filters.' : 'Actions across the platform will be recorded here.'} /> : (
            <div className="overflow-x-auto"><table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50"><tr><th className="th">When</th><th className="th">User</th><th className="th">Action</th><th className="th">Resource</th><th className="th">Description</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="td whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                    <td className="td whitespace-nowrap">{l.user ? <div className="flex items-center gap-2">{l.user.name}<RoleBadge role={l.user.role} /></div> : <span className="text-slate-400">System</span>}</td>
                    <td className="td whitespace-nowrap font-mono text-xs">{l.action}</td>
                    <td className="td whitespace-nowrap"><div>{l.resourceType}</div>{l.resourceId && <div className="font-mono text-[11px] text-slate-400">{l.resourceId.slice(-8)}</div>}</td>
                    <td className="td min-w-[260px]">{l.description}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        <Pagination meta={meta} onPage={setPage} />
      </div>
    </div>
  );
}
