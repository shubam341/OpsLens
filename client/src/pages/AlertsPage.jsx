import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bell, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import useFetch from '../hooks/useFetch';
import useListQuery from '../hooks/useListQuery';
import { alertApi, serviceApi } from '../services/endpoints';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/common/PageHeader';
import { FilterSelect, SearchInput } from '../components/common/Filters';
import { EmptyState, ErrorState, LoadingBlock } from '../components/common/Feedback';
import { AckBadge, SeverityBadge } from '../components/common/Badges';
import Pagination from '../components/common/Pagination';
import SimulatedBanner from '../components/common/SimulatedBanner';
import { SEVERITIES } from '../utils/constants';
import { errorMessage, timeAgo } from '../utils/format';

export default function AlertsPage() {
  const { canOperate } = useAuth();
  const [search] = useSearchParams();
  const { filters, setFilter, setPage, params } = useListQuery({ q: '', severity: '', acknowledged: search.get('acknowledged') || '', service: '' });
  const { data, meta, loading, error, reload } = useFetch(() => alertApi.list(params), [JSON.stringify(params)]);
  const services = useFetch(() => serviceApi.options(), []);
  const [busyId, setBusyId] = useState('');
  const filtered = ['q', 'severity', 'acknowledged', 'service'].some((k) => filters[k]);

  const ack = async (a) => {
    setBusyId(a.id);
    try { await alertApi.acknowledge(a.id); toast.success(`${a.alertId} acknowledged`); reload(); }
    catch (err) { toast.error(errorMessage(err)); } finally { setBusyId(''); }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Alerts" subtitle={meta ? `${meta.unacknowledged} unacknowledged` : 'Threshold breaches and warnings.'} />
      <SimulatedBanner />
      <div className="card">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 p-3">
          <SearchInput value={filters.q} onChange={(v) => setFilter('q', v)} placeholder="Search alerts" label="Search alerts" />
          <FilterSelect label="Severity" value={filters.severity} onChange={(v) => setFilter('severity', v)} options={SEVERITIES} />
          <FilterSelect label="Acknowledgement" allLabel="Any status" value={filters.acknowledged} onChange={(v) => setFilter('acknowledged', v)} options={[{ value: 'false', label: 'Unacknowledged' }, { value: 'true', label: 'Acknowledged' }]} />
          <FilterSelect label="Service" value={filters.service} onChange={(v) => setFilter('service', v)} options={(services.data || []).map((s) => ({ value: s.id, label: s.name }))} />
        </div>
        {loading && !data ? <LoadingBlock label="Loading alerts…" /> : error ? <ErrorState message={error} onRetry={reload} /> :
          data.length === 0 ? <EmptyState icon={Bell} title={filtered ? 'No alerts match your filters' : 'No alerts'} message={filtered ? 'Try changing or clearing the filters.' : 'Alerts are raised when simulated readings cross a threshold. Run a simulation from Monitoring.'} /> : (
            <div className="overflow-x-auto"><table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50"><tr><th className="th">ID</th><th className="th">Alert</th><th className="th">Service</th><th className="th">Severity</th><th className="th">Status</th><th className="th">Incident</th><th className="th">Raised</th>{canOperate && <th className="th"><span className="sr-only">Actions</span></th>}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="td font-mono text-xs">{a.alertId}</td>
                    <td className="td max-w-xs"><Link to={`/alerts/${a.id}`} className="font-medium text-slate-900 hover:text-brand-600">{a.title}</Link></td>
                    <td className="td">{a.service?.name}</td>
                    <td className="td"><SeverityBadge severity={a.severity} /></td>
                    <td className="td"><AckBadge acknowledged={a.acknowledged} /></td>
                    <td className="td">{a.incident ? <Link to={`/incidents/${a.incident.id}`} className="font-mono text-xs text-brand-600 hover:underline">{a.incident.incidentId}</Link> : <span className="text-slate-400">—</span>}</td>
                    <td className="td whitespace-nowrap">{timeAgo(a.createdAt)}</td>
                    {canOperate && <td className="td text-right">{!a.acknowledged && <button type="button" className="btn-secondary !py-1" disabled={busyId === a.id} onClick={() => ack(a)}><Check className="h-4 w-4" /> Acknowledge</button>}</td>}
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
