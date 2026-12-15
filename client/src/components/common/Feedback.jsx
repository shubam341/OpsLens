import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';

export const Spinner = ({ className = 'h-5 w-5' }) => <Loader2 className={`animate-spin ${className}`} aria-hidden="true" />;

export const LoadingBlock = ({ label = 'Loading…' }) => (
  <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
    <Spinner /> <span>{label}</span>
  </div>
);

export const EmptyState = ({ title, message, action, icon: Icon = Inbox }) => (
  <div className="flex flex-col items-center px-6 py-14 text-center">
    <div className="mb-3 rounded-full bg-slate-100 p-3 text-slate-400"><Icon className="h-6 w-6" /></div>
    <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
    {message && <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div role="alert" className="flex flex-col items-center px-6 py-12 text-center">
    <div className="mb-3 rounded-full bg-red-50 p-3 text-red-500"><AlertTriangle className="h-6 w-6" /></div>
    <h3 className="text-sm font-semibold text-slate-800">Couldn’t load this data</h3>
    <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>
    {onRetry && <button type="button" onClick={onRetry} className="btn-secondary mt-4">Try again</button>}
  </div>
);

export const Notice = ({ tone = 'amber', children }) => {
  const tones = { amber: 'border-amber-200 bg-amber-50 text-amber-900', blue: 'border-blue-200 bg-blue-50 text-blue-900', red: 'border-red-200 bg-red-50 text-red-800' };
  return <div className={`rounded-md border px-3 py-2 text-sm ${tones[tone]}`}>{children}</div>;
};
