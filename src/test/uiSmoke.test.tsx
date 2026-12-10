import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { LandingPage } from '../pages/LandingPage';
import { AuthPage } from '../pages/AuthPage';

function renderWithProviders(ui: React.ReactElement, initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('MedPulse UI Rendering & Flows', () => {
  it('renders LandingPage with search, specialties, and setup notice when env is unconfigured', async () => {
    renderWithProviders(<LandingPage />, '/');
    expect(await screen.findByText(/Trusted Doctors, Instant/i)).toBeInTheDocument();
    expect(screen.getByText(/Find Verified Doctors Near You/i)).toBeInTheDocument();
    expect(screen.getByText(/Supabase environment variables are not configured yet/i)).toBeInTheDocument();
  });

  it('renders AuthPage and toggles between Patient and Doctor registration fields', async () => {
    renderWithProviders(<AuthPage />, '/auth?mode=register');
    expect(await screen.findByText(/Health Passport Initialization/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Register as Doctor/i }));
    expect(
      screen.getByText(/Medical Credentials \(Verified by Admin before Activation\)/i)
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/NMC-2021-88412/i)).toBeInTheDocument();
  });
});
