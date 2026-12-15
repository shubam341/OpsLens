import { Link } from 'react-router-dom';
import { Notice } from '../components/common/Feedback';

// Honest placeholder: no email delivery exists in this build, so no recovery flow is offered.
export default function ForgotPasswordPage() {
  return (
    <div className="card p-7">
      <h1 className="text-xl font-semibold text-slate-900">Password recovery</h1>
      <div className="mt-4"><Notice tone="blue">Self-service password recovery is not available in this version of OpsLens, because the app doesn’t send email. Ask an administrator to help you regain access.</Notice></div>
      <p className="mt-4 text-sm text-slate-500">If you’re logged in you can change your password from the Profile page.</p>
      <Link to="/login" className="btn-secondary mt-6">Back to log in</Link>
    </div>
  );
}
