import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext';
import ProtectedRoute from '../src/routes/ProtectedRoute';
import LoginPage from '../src/pages/LoginPage';

vi.mock('../src/services/endpoints', () => ({
  authApi: { login: vi.fn(), me: vi.fn(), logout: vi.fn(), register: vi.fn() },
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
import { authApi } from '../src/services/endpoints';

const tree = (initial) => (
  <MemoryRouter initialEntries={[initial]}>
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}><Route path="/" element={<h1>Secret dashboard</h1>} /></Route>
        <Route element={<ProtectedRoute roles={['ADMIN']} />}><Route path="/users" element={<h1>Admin only</h1>} /></Route>
        <Route path="/forbidden" element={<h1>Access denied</h1>} />
      </Routes>
    </AuthProvider>
  </MemoryRouter>
);

describe('Protected routes', () => {
  it('redirects anonymous visitors to the login page', async () => {
    render(tree('/'));
    expect(await screen.findByRole('heading', { name: /log in to opslens/i })).toBeInTheDocument();
    expect(screen.queryByText('Secret dashboard')).not.toBeInTheDocument();
  });

  it('renders protected content for an authenticated session', async () => {
    localStorage.setItem('opslens_token', 't');
    authApi.me.mockResolvedValue({ data: { user: { id: '1', name: 'Eng', role: 'ENGINEER' } } });
    render(tree('/'));
    expect(await screen.findByText('Secret dashboard')).toBeInTheDocument();
  });

  it('blocks roles that are not allowed', async () => {
    localStorage.setItem('opslens_token', 't');
    authApi.me.mockResolvedValue({ data: { user: { id: '1', name: 'View', role: 'VIEWER' } } });
    render(tree('/users'));
    expect(await screen.findByText('Access denied')).toBeInTheDocument();
  });

  it('drops an invalid stored token and returns to login', async () => {
    localStorage.setItem('opslens_token', 'expired');
    authApi.me.mockRejectedValue({ response: { status: 401 } });
    render(tree('/'));
    expect(await screen.findByRole('heading', { name: /log in to opslens/i })).toBeInTheDocument();
    expect(localStorage.getItem('opslens_token')).toBeNull();
  });
});

describe('Login form', () => {
  it('shows validation errors and does not call the API', async () => {
    render(tree('/login'));
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('rejects a malformed email', async () => {
    render(tree('/login'));
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.type(screen.getByLabelText('Password'), 'whatever1');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
  });

  it('displays the server error for bad credentials', async () => {
    authApi.login.mockRejectedValue({ response: { data: { message: 'Invalid email or password' } } });
    render(tree('/login'));
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongpass1');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
  });

  it('logs in and navigates to the app, storing the token', async () => {
    authApi.login.mockResolvedValue({ data: { token: 'jwt-123', user: { id: '1', name: 'Maya Chen', role: 'ENGINEER' } } });
    render(tree('/login'));
    await userEvent.type(screen.getByLabelText('Email'), 'maya@opslens.dev');
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd!');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));
    await waitFor(() => expect(screen.getByText('Secret dashboard')).toBeInTheDocument());
    expect(localStorage.getItem('opslens_token')).toBe('jwt-123');
    expect(authApi.login).toHaveBeenCalledWith({ email: 'maya@opslens.dev', password: 'Passw0rd!' });
  });
});
