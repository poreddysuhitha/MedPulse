import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import type { UserRole } from './types/database';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { PatientDashboard } from './pages/PatientDashboard';
import { DoctorDashboard } from './pages/DoctorDashboard';
import { AdminDashboard } from './pages/AdminDashboard';

function RoleRoute({
  allowedRole,
  children,
}: {
  allowedRole: UserRole;
  children: ReactNode;
}) {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        Verifying encrypted session...
      </div>
    );
  }

  if (!user || !profile) {
    return <Navigate to="/auth?mode=login" replace />;
  }

  if (profile.role !== allowedRole) {
    const target =
      profile.role === 'admin'
        ? '/admin'
        : profile.role === 'doctor'
        ? '/doctor'
        : '/patient';
    return <Navigate to={target} replace />;
  }

  return <>{children}</>;
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route
              path="/patient"
              element={
                <RoleRoute allowedRole="patient">
                  <PatientDashboard />
                </RoleRoute>
              }
            />
            <Route
              path="/doctor"
              element={
                <RoleRoute allowedRole="doctor">
                  <DoctorDashboard />
                </RoleRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <RoleRoute allowedRole="admin">
                  <AdminDashboard />
                </RoleRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
