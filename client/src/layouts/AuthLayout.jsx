import { Outlet } from 'react-router-dom';
import { Brand } from '../components/layout/Sidebar';

export default function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="hidden flex-col justify-between bg-navy-900 p-10 text-white lg:flex">
        <div className="-ml-5"><Brand /></div>
        <div className="max-w-md">
          <h2 className="text-3xl font-semibold leading-snug">See what’s broken, who owns it, and how it was fixed.</h2>
          <p className="mt-4 text-slate-300">OpsLens keeps services, incidents, alerts and the full investigation timeline in one place for your engineering team.</p>
        </div>
        <p className="text-xs text-slate-400">Demo build. Monitoring data is simulated.</p>
      </div>
      <div className="flex items-center justify-center bg-slate-50 px-4 py-10">
        <div className="w-full max-w-md"><Outlet /></div>
      </div>
    </div>
  );
}
