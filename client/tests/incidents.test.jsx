import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import IncidentFormPage from '../src/pages/IncidentFormPage';
import IncidentDetailPage from '../src/pages/IncidentDetailPage';

vi.mock('../src/services/endpoints', () => ({
  incidentApi: { create: vi.fn(), get: vi.fn(), update: vi.fn(), changeStatus: vi.fn(), assign: vi.fn(), addNote: vi.fn(), remove: vi.fn() },
  serviceApi: { options: vi.fn() },
  userApi: { assignable: vi.fn() },
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
import { incidentApi, serviceApi, userApi } from '../src/services/endpoints';

const services = [{ id: 's1', name: 'Payment Service', environment: 'Production' }];
const engineers = [{ id: 'u1', name: 'Maya Chen', role: 'ENGINEER' }];

const baseIncident = (over = {}) => ({
  id: 'inc1', incidentId: 'INC-1001', title: 'DB connection failure', description: 'Payment DB refusing connections',
  severity: 'Critical', status: 'Open', service: { id: 's1', name: 'Payment Service', status: 'Down' },
  assignedTo: null, createdBy: { name: 'Ava' }, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  resolutionNotes: '', resolvedAt: null, notes: [], timeline: [{ id: 't1', type: 'created', message: 'Incident created', actor: { name: 'Ava' }, createdAt: new Date().toISOString() }],
  linkedAlerts: [], permissions: { canEdit: true, canAssign: true, canChangeStatus: true, canAddNotes: true, canDelete: false }, ...over,
});

describe('Incident creation', () => {
  const view = () => render(
    <MemoryRouter initialEntries={['/incidents/new']}>
      <Routes>
        <Route path="/incidents/new" element={<IncidentFormPage />} />
        <Route path="/incidents/:id" element={<h1>Detail page</h1>} />
      </Routes>
    </MemoryRouter>
  );

  it('validates required fields before calling the API', async () => {
    serviceApi.options.mockResolvedValue({ data: services });
    userApi.assignable.mockResolvedValue({ data: engineers });
    view();
    await userEvent.click(await screen.findByRole('button', { name: /create incident/i }));
    expect(await screen.findByText('Title is required')).toBeInTheDocument();
    expect(screen.getByText('Description is required')).toBeInTheDocument();
    expect(screen.getByText('Select the affected service')).toBeInTheDocument();
    expect(incidentApi.create).not.toHaveBeenCalled();
  });

  it('submits a valid incident to the backend and navigates to it', async () => {
    serviceApi.options.mockResolvedValue({ data: services });
    userApi.assignable.mockResolvedValue({ data: engineers });
    incidentApi.create.mockResolvedValue({ data: { id: 'new1', incidentId: 'INC-1002' } });
    view();
    await userEvent.type(await screen.findByLabelText(/^title/i), 'Payment database failure');
    await userEvent.type(screen.getByLabelText(/^description/i), 'Connections refused since 14:00');
    await userEvent.selectOptions(screen.getByLabelText(/affected service/i), 's1');
    await userEvent.selectOptions(screen.getByLabelText(/^severity/i), 'Critical');
    await userEvent.selectOptions(screen.getByLabelText(/assign engineer/i), 'u1');
    await userEvent.click(screen.getByRole('button', { name: /create incident/i }));
    await waitFor(() => expect(incidentApi.create).toHaveBeenCalledWith({
      title: 'Payment database failure', description: 'Connections refused since 14:00', service: 's1', severity: 'Critical', assignedTo: 'u1',
    }));
    expect(await screen.findByText('Detail page')).toBeInTheDocument();
  });

  it('shows the server error when creation fails', async () => {
    serviceApi.options.mockResolvedValue({ data: services });
    userApi.assignable.mockResolvedValue({ data: engineers });
    incidentApi.create.mockRejectedValue({ response: { data: { message: 'Affected service does not exist' } } });
    view();
    await userEvent.type(await screen.findByLabelText(/^title/i), 'Something broke');
    await userEvent.type(screen.getByLabelText(/^description/i), 'Details of the failure');
    await userEvent.selectOptions(screen.getByLabelText(/affected service/i), 's1');
    await userEvent.click(screen.getByRole('button', { name: /create incident/i }));
    expect(await screen.findByText('Affected service does not exist')).toBeInTheDocument();
  });
});

describe('Incident status workflow', () => {
  const view = () => render(
    <MemoryRouter initialEntries={['/incidents/inc1']}>
      <Routes><Route path="/incidents/:id" element={<IncidentDetailPage />} /></Routes>
    </MemoryRouter>
  );

  it('shows only the transitions allowed from the current status', async () => {
    userApi.assignable.mockResolvedValue({ data: engineers });
    incidentApi.get.mockResolvedValue({ data: baseIncident() });
    view();
    expect(await screen.findByRole('button', { name: /start investigating/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /resolve/i })).not.toBeInTheDocument();
  });

  it('moves Open → Investigating through the API and reloads', async () => {
    userApi.assignable.mockResolvedValue({ data: engineers });
    incidentApi.get.mockResolvedValueOnce({ data: baseIncident() }).mockResolvedValue({ data: baseIncident({ status: 'Investigating' }) });
    incidentApi.changeStatus.mockResolvedValue({ data: {} });
    view();
    await userEvent.click(await screen.findByRole('button', { name: /start investigating/i }));
    await waitFor(() => expect(incidentApi.changeStatus).toHaveBeenCalledWith('inc1', { status: 'Investigating' }));
    expect(await screen.findByRole('button', { name: /resolve…/i })).toBeInTheDocument();
  });

  it('requires resolution notes before resolving', async () => {
    userApi.assignable.mockResolvedValue({ data: engineers });
    incidentApi.get.mockResolvedValue({ data: baseIncident({ status: 'Investigating' }) });
    view();
    await userEvent.click(await screen.findByRole('button', { name: /resolve…/i }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /resolve incident/i }));
    expect(await within(dialog).findByText(/describe the resolution/i)).toBeInTheDocument();
    expect(incidentApi.changeStatus).not.toHaveBeenCalled();

    incidentApi.changeStatus.mockResolvedValue({ data: {} });
    await userEvent.type(within(dialog).getByLabelText(/resolution notes/i), 'Raised pool size and fixed connection leak');
    await userEvent.click(within(dialog).getByRole('button', { name: /resolve incident/i }));
    await waitFor(() => expect(incidentApi.changeStatus).toHaveBeenCalledWith('inc1', { status: 'Resolved', resolutionNotes: 'Raised pool size and fixed connection leak' }));
  });

  it('offers reopening for resolved incidents and displays the resolution', async () => {
    userApi.assignable.mockResolvedValue({ data: engineers });
    incidentApi.get.mockResolvedValue({ data: baseIncident({ status: 'Resolved', resolutionNotes: 'Fixed the leak', resolvedAt: new Date().toISOString() }) });
    view();
    expect(await screen.findByText('Fixed the leak')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reopen for investigation/i })).toBeInTheDocument();
  });

  it('hides workflow controls for read-only users', async () => {
    userApi.assignable.mockResolvedValue({ data: [] });
    incidentApi.get.mockResolvedValue({ data: baseIncident({ permissions: { canEdit: false, canAssign: false, canChangeStatus: false, canAddNotes: false, canDelete: false } }) });
    view();
    expect(await screen.findByText(/read-only access/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /start investigating/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/new investigation note/i)).not.toBeInTheDocument();
  });

  it('adds an investigation note via the API', async () => {
    userApi.assignable.mockResolvedValue({ data: engineers });
    incidentApi.get.mockResolvedValue({ data: baseIncident({ status: 'Investigating' }) });
    incidentApi.addNote.mockResolvedValue({ data: {} });
    view();
    await userEvent.type(await screen.findByLabelText(/new investigation note/i), 'Connection pool maxed out');
    await userEvent.click(screen.getByRole('button', { name: /add note/i }));
    await waitFor(() => expect(incidentApi.addNote).toHaveBeenCalledWith('inc1', 'Connection pool maxed out'));
  });

  it('shows an error state when the incident cannot be loaded', async () => {
    userApi.assignable.mockResolvedValue({ data: [] });
    incidentApi.get.mockRejectedValue({ response: { data: { message: 'Incident not found' } } });
    view();
    expect(await screen.findByRole('alert')).toHaveTextContent('Incident not found');
  });
});
