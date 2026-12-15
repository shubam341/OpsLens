import { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/endpoints';
import PageHeader from '../components/common/PageHeader';
import FormField from '../components/common/FormField';
import { RoleBadge } from '../components/common/Badges';
import { Spinner } from '../components/common/Feedback';
import { errorMessage, formatDate } from '../utils/format';

const PERMISSIONS = {
  ADMIN: 'Full access: manage users, services, incidents, alerts and analytics.',
  ENGINEER: 'Create and investigate incidents, add notes, acknowledge alerts and run simulations.',
  VIEWER: 'Read-only access to the dashboard, services, incidents and monitoring.',
};

export default function ProfilePage() {
  const { user, setUser, updateToken } = useAuth();
  const [pwError, setPwError] = useState('');
  const profile = useForm({ defaultValues: { name: user.name } });
  const pw = useForm({ defaultValues: { currentPassword: '', newPassword: '', confirm: '' } });

  const saveProfile = async ({ name }) => {
    try { const res = await authApi.updateProfile({ name }); setUser(res.data.user); toast.success('Profile updated'); }
    catch (err) { toast.error(errorMessage(err)); }
  };
  const changePassword = async ({ currentPassword, newPassword }) => {
    setPwError('');
    try { const res = await authApi.changePassword({ currentPassword, newPassword }); updateToken(res.data.token); pw.reset(); toast.success('Password changed'); }
    catch (err) { setPwError(errorMessage(err)); }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Profile" subtitle="Your account information and security settings." />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">Account</h2>
          <dl className="mb-5 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-slate-500">Email</dt><dd>{user.email}</dd></div>
            <div><dt className="text-xs text-slate-500">Role</dt><dd><RoleBadge role={user.role} /></dd></div>
            <div><dt className="text-xs text-slate-500">Member since</dt><dd>{formatDate(user.createdAt)}</dd></div>
            <div><dt className="text-xs text-slate-500">Last login</dt><dd>{user.lastLoginAt ? formatDate(user.lastLoginAt) : '—'}</dd></div>
          </dl>
          <p className="mb-5 rounded-md bg-slate-50 p-3 text-sm text-slate-600">{PERMISSIONS[user.role]}</p>
          <form onSubmit={profile.handleSubmit(saveProfile)} noValidate className="space-y-3">
            <FormField label="Display name" htmlFor="p-name" error={profile.formState.errors.name?.message}>
              <input id="p-name" className="input" {...profile.register('name', { required: 'Name is required', minLength: { value: 2, message: 'At least 2 characters' } })} />
            </FormField>
            <button type="submit" className="btn-primary" disabled={profile.formState.isSubmitting}>{profile.formState.isSubmitting && <Spinner className="h-4 w-4" />} Save name</button>
          </form>
        </section>
        <section className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">Change password</h2>
          <form onSubmit={pw.handleSubmit(changePassword)} noValidate className="space-y-3">
            {pwError && <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{pwError}</div>}
            <FormField label="Current password" htmlFor="cur" error={pw.formState.errors.currentPassword?.message}>
              <input id="cur" type="password" autoComplete="current-password" className="input" {...pw.register('currentPassword', { required: 'Enter your current password' })} />
            </FormField>
            <FormField label="New password" htmlFor="new" hint="At least 8 characters, with a letter and a number." error={pw.formState.errors.newPassword?.message}>
              <input id="new" type="password" autoComplete="new-password" className="input"
                {...pw.register('newPassword', { required: 'Enter a new password', minLength: { value: 8, message: 'At least 8 characters' }, validate: (v) => (/[A-Za-z]/.test(v) && /\d/.test(v)) || 'Needs a letter and a number' })} />
            </FormField>
            <FormField label="Confirm new password" htmlFor="conf" error={pw.formState.errors.confirm?.message}>
              <input id="conf" type="password" autoComplete="new-password" className="input"
                {...pw.register('confirm', { required: 'Confirm the new password', validate: (v) => v === pw.getValues('newPassword') || 'Passwords do not match' })} />
            </FormField>
            <button type="submit" className="btn-primary" disabled={pw.formState.isSubmitting}>{pw.formState.isSubmitting && <Spinner className="h-4 w-4" />} Update password</button>
          </form>
        </section>
      </div>
    </div>
  );
}
