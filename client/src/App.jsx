import { Link, Route, Routes } from 'react-router-dom';
import ProtectedRoute, { PublicOnlyRoute } from './routes/ProtectedRoute';
import AppLayout from './layouts/AppLayout';
import AuthLayout from './layouts/AuthLayout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import DashboardPage from './pages/DashboardPage';
import ServicesPage from './pages/ServicesPage';
import ServiceDetailPage from './pages/ServiceDetailPage';
import IncidentsPage from './pages/IncidentsPage';
import IncidentFormPage from './pages/IncidentFormPage';
import IncidentDetailPage from './pages/IncidentDetailPage';
import AlertsPage from './pages/AlertsPage';
import AlertDetailPage from './pages/AlertDetailPage';
import MonitoringPage from './pages/MonitoringPage';
import MonitoringServicePage from './pages/MonitoringServicePage';
import ActivityPage from './pages/ActivityPage';
import UsersPage from './pages/UsersPage';
import ProfilePage from './pages/ProfilePage';

const Message = ({ title, text }) => (
  <div className="mx-auto max-w-md py-24 text-center">
    <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
    <p className="mt-2 text-sm text-slate-500">{text}</p>
    <Link to="/" className="btn-primary mt-6">Back to dashboard</Link>
  </div>
);

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/services/:id" element={<ServiceDetailPage />} />
          <Route path="/incidents" element={<IncidentsPage />} />
          <Route element={<ProtectedRoute roles={['ADMIN', 'ENGINEER']} />}>
            <Route path="/incidents/new" element={<IncidentFormPage />} />
            <Route path="/incidents/:id/edit" element={<IncidentFormPage />} />
          </Route>
          <Route path="/incidents/:id" element={<IncidentDetailPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/alerts/:id" element={<AlertDetailPage />} />
          <Route path="/monitoring" element={<MonitoringPage />} />
          <Route path="/monitoring/:serviceId" element={<MonitoringServicePage />} />
          <Route path="/activity" element={<ActivityPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route element={<ProtectedRoute roles={['ADMIN']} />}>
            <Route path="/users" element={<UsersPage />} />
          </Route>
          <Route path="/forbidden" element={<Message title="Access denied" text="Your role does not allow you to view this page." />} />
          <Route path="*" element={<Message title="Page not found" text="The page you’re looking for doesn’t exist." />} />
        </Route>
      </Route>
    </Routes>
  );
}
