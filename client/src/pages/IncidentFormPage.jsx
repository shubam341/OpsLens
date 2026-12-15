import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { incidentApi, serviceApi, userApi } from '../services/endpoints';
import useFetch from '../hooks/useFetch';
import PageHeader from '../components/common/PageHeader';
import FormField from '../components/common/FormField';
import { ErrorState, LoadingBlock, Notice, Spinner } from '../components/common/Feedback';
import { SEVERITIES } from '../utils/constants';
import { errorMessage } from '../utils/format';

export default function IncidentFormPage() {
  const { id } = useParams();
  const editing = !!id;
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const [serverError, setServerError] = useState('');

  const services = useFetch(() => serviceApi.options(), []);
  const users = useFetch(() => userApi.assignable(), []);
  const existing = useFetch(() => (editing ? incidentApi.get(id) : Promise.resolve({ data: null })), [id]);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      title: search.get('title') || '', description: search.get('description') || '', service: search.get('service') || '',
      severity: search.get('severity') || 'Medium', assignedTo: '',
    },
  });

  useEffect(() => {
    const inc = existing.data;
    if (inc) reset({ title: inc.title, description: inc.description, service: inc.service?.id || '', severity: inc.severity, assignedTo: inc.assignedTo?.id || '' });
  }, [existing.data, reset]);

  const alertId = search.get('alert');

  const onSubmit = async (v) => {
    setServerError('');
    try {
      if (editing) {
        await incidentApi.update(id, { title: v.title, description: v.description, service: v.service, severity: v.severity });
        toast.success('Incident updated');
        navigate(`/incidents/${id}`);
      } else {
        const res = await incidentApi.create({ title: v.title, description: v.description, service: v.service, severity: v.severity, ...(v.assignedTo ? { assignedTo: v.assignedTo } : {}), ...(alertId ? { alert: alertId } : {}) });
        toast.success(`Incident ${res.data.incidentId} created`);
        navigate(`/incidents/${res.data.id}`);
      }
    } catch (err) { setServerError(errorMessage(err)); }
  };

  if ((editing && existing.loading) || services.loading) return <LoadingBlock label="Loading form…" />;
  if (existing.error) return <div className="card"><ErrorState message={existing.error} onRetry={existing.reload} /></div>;
  if (services.error) return <div className="card"><ErrorState message={services.error} onRetry={services.reload} /></div>;

  return (
    <div>
      <PageHeader title={editing ? `Edit ${existing.data?.incidentId}` : 'Report an incident'}
        breadcrumbs={[{ label: 'Incidents', to: '/incidents' }, { label: editing ? 'Edit' : 'New incident' }]} />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="card max-w-2xl space-y-4 p-6" aria-label={editing ? 'Edit incident' : 'Create incident'}>
        {alertId && !editing && <Notice tone="blue">This incident will be linked to the alert you came from.</Notice>}
        {serverError && <Notice tone="red">{serverError}</Notice>}
        <FormField label="Title" htmlFor="inc-title" required error={errors.title?.message}>
          <input id="inc-title" className={`input ${errors.title ? 'input-error' : ''}`} placeholder="e.g. Payment database connection failure"
            {...register('title', { required: 'Title is required', minLength: { value: 3, message: 'Title must be at least 3 characters' }, maxLength: { value: 140, message: 'Title must be at most 140 characters' } })} />
        </FormField>
        <FormField label="Description" htmlFor="inc-desc" required error={errors.description?.message}>
          <textarea id="inc-desc" rows={5} className={`input ${errors.description ? 'input-error' : ''}`} placeholder="What is happening, since when, and who is affected?"
            {...register('description', { required: 'Description is required', minLength: { value: 5, message: 'Description must be at least 5 characters' } })} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Affected service" htmlFor="inc-service" required error={errors.service?.message}>
            <select id="inc-service" className={`input ${errors.service ? 'input-error' : ''}`} {...register('service', { required: 'Select the affected service' })}>
              <option value="">Select a service…</option>
              {(services.data || []).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.environment})</option>)}
            </select>
          </FormField>
          <FormField label="Severity" htmlFor="inc-sev" required>
            <select id="inc-sev" className="input" {...register('severity', { required: true })}>{SEVERITIES.map((s) => <option key={s}>{s}</option>)}</select>
          </FormField>
        </div>
        {!editing && (
          <FormField label="Assign engineer" htmlFor="inc-assignee" hint="Optional. You can assign or change this later.">
            <select id="inc-assignee" className="input" {...register('assignedTo')}>
              <option value="">Unassigned</option>
              {(users.data || []).map((u) => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
            </select>
          </FormField>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>{isSubmitting && <Spinner className="h-4 w-4" />}{editing ? 'Save changes' : 'Create incident'}</button>
        </div>
      </form>
    </div>
  );
}
