import { useForm } from 'react-hook-form';
import FormField from '../common/FormField';
import { Spinner } from '../common/Feedback';
import { CATEGORIES, ENVIRONMENTS, SERVICE_STATUSES } from '../../utils/constants';
import { slugify } from '../../utils/format';

const METRICS = [
  { key: 'cpu', label: 'CPU (%)' },
  { key: 'memory', label: 'Memory (%)' },
  { key: 'responseTime', label: 'Response time (ms)' },
];

const toDefaults = (s) => ({
  name: s?.name || '', key: s?.key || '', description: s?.description || '', category: s?.category || 'API',
  environment: s?.environment || 'Production', team: s?.team || '', endpointUrl: s?.endpointUrl || '', status: s?.status || 'Operational',
  thresholds: {
    cpu: { warning: s?.thresholds?.cpu?.warning ?? 70, critical: s?.thresholds?.cpu?.critical ?? 90 },
    memory: { warning: s?.thresholds?.memory?.warning ?? 75, critical: s?.thresholds?.memory?.critical ?? 90 },
    responseTime: { warning: s?.thresholds?.responseTime?.warning ?? 500, critical: s?.thresholds?.responseTime?.critical ?? 1000 },
  },
});

export default function ServiceForm({ service, onSubmit, onCancel, serverError }) {
  const editing = !!service;
  const { register, handleSubmit, watch, setValue, getValues, formState: { errors, isSubmitting, dirtyFields } } = useForm({ defaultValues: toDefaults(service) });

  const submit = (v) => {
    const num = (x) => Number(x);
    const payload = {
      ...v, key: v.key || slugify(v.name),
      thresholds: Object.fromEntries(METRICS.map((m) => [m.key, { warning: num(v.thresholds[m.key].warning), critical: num(v.thresholds[m.key].critical) }])),
    };
    return onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4" aria-label={editing ? 'Edit service' : 'Create service'}>
      {serverError && <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</div>}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Service name" htmlFor="svc-name" required error={errors.name?.message}>
          <input id="svc-name" className={`input ${errors.name ? 'input-error' : ''}`}
            {...register('name', {
              required: 'Service name is required', minLength: { value: 2, message: 'Name must be at least 2 characters' },
              onChange: (e) => { if (!editing && !dirtyFields.key) setValue('key', slugify(e.target.value)); },
            })} />
        </FormField>
        <FormField label="Identifier" htmlFor="svc-key" error={errors.key?.message} hint="Unique, lowercase, hyphen-separated.">
          <input id="svc-key" className={`input font-mono ${errors.key ? 'input-error' : ''}`}
            {...register('key', { pattern: { value: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, message: 'Use lowercase letters, numbers and hyphens only' } })} />
        </FormField>
      </div>
      <FormField label="Description" htmlFor="svc-desc" error={errors.description?.message}>
        <textarea id="svc-desc" rows={2} className="input" {...register('description', { maxLength: { value: 500, message: 'Keep it under 500 characters' } })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label="Category" htmlFor="svc-cat"><select id="svc-cat" className="input" {...register('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></FormField>
        <FormField label="Environment" htmlFor="svc-env"><select id="svc-env" className="input" {...register('environment')}>{ENVIRONMENTS.map((c) => <option key={c}>{c}</option>)}</select></FormField>
        <FormField label="Status" htmlFor="svc-status"><select id="svc-status" className="input" {...register('status')}>{SERVICE_STATUSES.map((c) => <option key={c}>{c}</option>)}</select></FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Owner team" htmlFor="svc-team" required error={errors.team?.message}>
          <input id="svc-team" className={`input ${errors.team ? 'input-error' : ''}`} {...register('team', { required: 'Owner team is required' })} />
        </FormField>
        <FormField label="Endpoint URL" htmlFor="svc-url" error={errors.endpointUrl?.message} hint="Optional. Not called by OpsLens.">
          <input id="svc-url" type="url" placeholder="https://" className={`input ${errors.endpointUrl ? 'input-error' : ''}`}
            {...register('endpointUrl', { pattern: { value: /^https?:\/\/\S+$/i, message: 'Must start with http:// or https://' } })} />
        </FormField>
      </div>

      <fieldset className="rounded-md border border-slate-200 p-3">
        <legend className="px-1 text-sm font-medium text-slate-700">Alert thresholds (used by simulated monitoring)</legend>
        <div className="space-y-2">
          {METRICS.map((m) => (
            <div key={m.key} className="grid items-start gap-2 sm:grid-cols-[140px_1fr_1fr]">
              <span className="pt-2 text-sm text-slate-600">{m.label}</span>
              <div>
                <input aria-label={`${m.label} warning`} type="number" min="0" step="any" placeholder="Warning" className={`input ${errors.thresholds?.[m.key]?.warning ? 'input-error' : ''}`}
                  {...register(`thresholds.${m.key}.warning`, { required: 'Required', min: { value: 0, message: 'Must be positive' } })} />
              </div>
              <div>
                <input aria-label={`${m.label} critical`} type="number" min="0" step="any" placeholder="Critical" className={`input ${errors.thresholds?.[m.key]?.critical ? 'input-error' : ''}`}
                  {...register(`thresholds.${m.key}.critical`, {
                    required: 'Required',
                    validate: (val) => Number(val) > Number(getValues(`thresholds.${m.key}.warning`)) || 'Critical must be higher than warning',
                  })} />
                {errors.thresholds?.[m.key]?.critical && <p role="alert" className="mt-1 text-xs text-red-600">{errors.thresholds[m.key].critical.message}</p>}
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={isSubmitting}>{isSubmitting && <Spinner className="h-4 w-4" />}{editing ? 'Save changes' : 'Create service'}</button>
      </div>
    </form>
  );
}
