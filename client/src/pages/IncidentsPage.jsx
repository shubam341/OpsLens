import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowDown, ArrowUp, Plus } from 'lucide-react';
import useFetch from '../hooks/useFetch';
import useListQuery from '../hooks/useListQuery';
import { incidentApi, serviceApi } from '../services/endpoints';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/common/PageHeader';
import { FilterSelect, SearchInput } from '../components/common/Filters';
import { EmptyState, ErrorState, LoadingBlock } from '../components/common/Feedback';
import { IncidentStatusBadge, SeverityBadge } from '../components/common/Badges';
import Pagination from '../components/common/Pagination';
import { INCIDENT_STATUSES, SEVERITIES } from '../utils/constants';
import { formatDateTime } from '../utils/format';

export default function IncidentsPage() {
  const { canOperate } = useAuth();
  const { filters, setFilter, setPage, params } = useListQuery({ q: '', status: '', severity: '', service: '', assignedTo: '', sort: 'createdAt', order: 'desc' });
  const { data, meta, loading, error, reload } = useFetch(() => incidentApi.list(params), [JSON.stringify(params)]);
  const services = useFetch(() => serviceApi.options(), []);
  const filtered = ['q', 'status', 'severity', 'service', 'assignedTo'].some((k) => filters[k]);

  const toggleSort = (field) => {
    if (filters.sort === field) setFilter('order', filters.order === 'desc' ? 'asc' : 'desc');
    else { setFilter('sort', field); setFilter('order', 'desc'); }
  };
  const SortBtn = ({ field, children }) => (
    <button type="button" onClick={() => toggleSort(field)} className="inline-flex items-center gap-1 font-medium hover:text-slate-800" aria-label={`Sort by ${children}`}>
      {children}{filters.sort === field && (filters.order === 'desc' ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
    </button>
  );

  return (
    <div>
      <PageHeader title="Incidents" subtitle="Track, investigate and resolve technical incidents."
        actions={canOperate && <Link to="/incidents/new" className="btn-primary"><Plus className="h-4 w-4" /> Report incident</Link>} />
      <div className="card">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 p-3">
          <SearchInput value={filters.q} onChange={(v) => setFilter('q', v)} placeholder="Search title, description or ID" label="Search incidents" />
          <FilterSelect label="Status" value={filters.status} onChange={(v) => setFilter('status', v)} options={INCIDENT_STATUSES} />
          <FilterSelect label="Severity" value={filters.severity} onChange={(v) => setFilter('severity', v)} options={SEVERITIES} />
          <FilterSelect label="Service" value={filters.service} onChange={(v) => setFilter('service', v)} options={(services.data || []).map((s) => ({ value: s.id, label: s.name }))} />
          <FilterSelect label="Assignee" allLabel="Any assignee" value={filters.assignedTo} onChange={(v) => setFilter('assignedTo', v)} options={[{ value: 'me', label: 'Assigned to me' }, { value: 'unassigned', label: 'Unassigned' }]} />
        </div>
        {loading && !data ? <LoadingBlock label="Loading incidents…" /> : error ? <ErrorState message={error} onRetry={reload} /> :
          data.length === 0 ? (
            <EmptyState icon={AlertTriangle} title={filtered ? 'No incidents match your filters' : 'No incidents reported'} message={filtered ? 'Try changing or clearing the filters.' : 'When something breaks, report it here to start an investigation.'}
              action={canOperate && !filtered && <Link to="/incidents/new" className="btn-primary">Report incident</Link>} />
          ) : (
            <div className="overflow-x-auto"><table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50"><tr>
                <th className="th">ID</th><th className="th">Title</th><th className="th">Service</th>
                <th className="th"><SortBtn field="severity">Severity</SortBtn></th><th className="th">Status</th><th className="th">Assignee</th>
                <th className="th"><SortBtn field="createdAt">Created</SortBtn></th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((i) => (
                  <tr key={i.id} className="hover:bg-slate-50">
                    <td className="td font-mono text-xs">{i.incidentId}</td>
                    <td className="td max-w-xs"><Link to={`/incidents/${i.id}`} className="font-medium text-slate-900 hover:text-brand-600">{i.title}</Link></td>
                    <td className="td">{i.service?.name || '—'}</td>
                    <td className="td"><SeverityBadge severity={i.severity} /></td>
                    <td className="td"><IncidentStatusBadge status={i.status} /></td>
                    <td className="td">{i.assignedTo?.name || <span className="text-slate-400">Unassigned</span>}</td>
                    <td className="td whitespace-nowrap">{formatDateTime(i.createdAt)}</td>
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
