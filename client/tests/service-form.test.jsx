import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ServiceForm from '../src/components/services/ServiceForm';

describe('ServiceForm', () => {
  it('requires a name and an owner team', async () => {
    const onSubmit = vi.fn();
    render(<ServiceForm onSubmit={onSubmit} onCancel={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /create service/i }));
    expect(await screen.findByText('Service name is required')).toBeInTheDocument();
    expect(screen.getByText('Owner team is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('auto-generates the identifier and submits numeric thresholds', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(<ServiceForm onSubmit={onSubmit} onCancel={() => {}} />);
    await userEvent.type(screen.getByLabelText(/service name/i), 'Payment Service');
    expect(screen.getByLabelText('Identifier')).toHaveValue('payment-service');
    await userEvent.type(screen.getByLabelText(/owner team/i), 'Payments');
    await userEvent.click(screen.getByRole('button', { name: /create service/i }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const payload = onSubmit.mock.calls[0][0];
    expect(payload).toMatchObject({ name: 'Payment Service', key: 'payment-service', team: 'Payments', status: 'Operational' });
    expect(payload.thresholds.cpu).toEqual({ warning: 70, critical: 90 });
  });

  it('rejects critical thresholds that are not above warning', async () => {
    const onSubmit = vi.fn();
    render(<ServiceForm onSubmit={onSubmit} onCancel={() => {}} />);
    await userEvent.type(screen.getByLabelText(/service name/i), 'Svc');
    await userEvent.type(screen.getByLabelText(/owner team/i), 'Team');
    const crit = screen.getByLabelText('CPU (%) critical');
    await userEvent.clear(crit);
    await userEvent.type(crit, '10');
    await userEvent.click(screen.getByRole('button', { name: /create service/i }));
    expect(await screen.findByText('Critical must be higher than warning')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('validates the endpoint URL and shows server errors', async () => {
    render(<ServiceForm onSubmit={vi.fn()} onCancel={() => {}} serverError="A record with this key already exists" />);
    expect(screen.getByRole('alert')).toHaveTextContent('already exists');
    await userEvent.type(screen.getByLabelText(/service name/i), 'Svc');
    await userEvent.type(screen.getByLabelText(/owner team/i), 'Team');
    await userEvent.type(screen.getByLabelText(/endpoint url/i), 'ftp://nope');
    await userEvent.click(screen.getByRole('button', { name: /create service/i }));
    expect(await screen.findByText('Must start with http:// or https://')).toBeInTheDocument();
  });
});
