import { AlertCircle, ArrowRightLeft, Bell, CheckCircle2, MessageSquare, Pencil, PlusCircle, RotateCcw, UserPlus } from 'lucide-react';
import { formatDateTime } from '../../utils/format';

const ICONS = {
  created: [PlusCircle, 'text-brand-600 bg-brand-50'],
  assigned: [UserPlus, 'text-violet-600 bg-violet-50'],
  status_changed: [ArrowRightLeft, 'text-blue-600 bg-blue-50'],
  note_added: [MessageSquare, 'text-slate-600 bg-slate-100'],
  updated: [Pencil, 'text-slate-600 bg-slate-100'],
  resolved: [CheckCircle2, 'text-emerald-600 bg-emerald-50'],
  reopened: [RotateCcw, 'text-amber-600 bg-amber-50'],
  alert_linked: [Bell, 'text-amber-600 bg-amber-50'],
};

export default function IncidentTimeline({ events = [] }) {
  if (events.length === 0) return <p className="text-sm text-slate-500">No activity recorded yet.</p>;
  const ordered = [...events].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return (
    <ol className="relative space-y-5" aria-label="Incident timeline">
      {ordered.map((e, idx) => {
        const [Icon, tone] = ICONS[e.type] || [AlertCircle, 'text-slate-600 bg-slate-100'];
        return (
          <li key={e.id || idx} className="relative flex gap-3">
            {idx < ordered.length - 1 && <span className="absolute left-[15px] top-8 h-[calc(100%+4px)] w-px bg-slate-200" aria-hidden="true" />}
            <span className={`z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tone}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
            <div className="min-w-0 pt-0.5">
              <p className="break-words text-sm text-slate-800">{e.message}</p>
              <p className="text-xs text-slate-500">{e.actor?.name || 'System'} · {formatDateTime(e.createdAt)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
