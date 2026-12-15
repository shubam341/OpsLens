import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage from '../src/pages/DashboardPage';

vi.mock('../src/services/endpoints', () => ({ dashboardApi: { summary: vi.fn(), analytics: vi.fn() } }));
import { dashboardApi } from '../src/services/endpoints';

const summary = {
  services: { total: 5, operational: 3, degraded: 1, down: 1 },
  incidents: { total: 9, open: 3, investigating: 2, resolved: 4, critical: 1 },
  alerts: { unacknowledged: 4 },
  recentIncidents: [{ id: 'i1', incidentId: 'INC-1001', title: 'Payment DB down', severity: 'Critical', status: 'Open', service: { name: 'Payment Service' }, createdAt: new Date().toISOString() }],
  recentAlerts: [], recentActivity: [{ id: 'a1', description: 'Ava created a service', createdAt: new Date().toISOString() }],
};
const analytics = {
  days: 14,
  incidentsBySeverity: [{ name: 'Low', value: 1 }, { name: 'Medium', value: 2 }, { name: 'High', value: 3 }, { name: 'Critical', value: 1 }],
  incidentsByStatus: [{ name: 'Open', value: 3 }, { name: 'Investigating', value: 2 }, { name: 'Resolved', value: 4 }],
  serviceHealth: [{ name: 'Operational', value: 3 }, { name: 'Degraded', value: 1 }, { name: 'Down', value: 1 }],
  incidentTrend: [{ date: '2026-12-14', created: 2, resolved: 1 }], metricTrends: [],
};
const view = () => render(<MemoryRouter><DashboardPage /></MemoryRouter>);

describe('Dashboard', () => {
  it('shows a loading state first', () => {
    dashboardApi.summary.mockReturnValue(new Promise(() => {}));
    dashboardApi.analytics.mockReturnValue(new Promise(() => {}));
    view();
    expect(screen.getByRole('status')).toHaveTextContent(/loading dashboard/i);
  });

  it('renders every statistic from the API payload', async () => {
    dashboardApi.summary.mockResolvedValue({ data: summary });
    dashboardApi.analytics.mockResolvedValue({ data: analytics });
    view();
    expect(await screen.findByTestId('stat-Total services')).toHaveTextContent('5');
    expect(screen.getByTestId('stat-Operational')).toHaveTextContent('3');
    expect(screen.getByTestId('stat-Down')).toHaveTextContent('1');
    expect(screen.getByTestId('stat-Total incidents')).toHaveTextContent('9');
    expect(screen.getByTestId('stat-Critical incidents')).toHaveTextContent('1');
    expect(screen.getByTestId('stat-Unacknowledged alerts')).toHaveTextContent('4');
    expect(screen.getByText('Payment DB down')).toBeInTheDocument();
    expect(screen.getByText(/no alerts/i)).toBeInTheDocument(); // empty state for alerts
    expect(screen.getByText(/SIMULATED DATA/)).toBeInTheDocument();
  });

  it('shows an error state with retry when the API fails', async () => {
    dashboardApi.summary.mockRejectedValue({ response: { data: { message: 'Database unavailable' } } });
    dashboardApi.analytics.mockResolvedValue({ data: analytics });
    view();
    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable');
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});
