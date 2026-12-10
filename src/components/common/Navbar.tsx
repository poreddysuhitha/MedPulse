import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  LogOut,
  Menu,
  ShieldAlert,
  Stethoscope,
  UserCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { NotificationBell } from './NotificationBell';
import { SetupBanner } from './SetupBanner';

export function Navbar({ onTriggerSos }: { onTriggerSos?: () => void }) {
  const { user, profile, doctorProfile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardPath =
    profile?.role === 'admin'
      ? '/admin'
      : profile?.role === 'doctor'
      ? '/doctor'
      : '/patient';

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <>
      <SetupBanner />
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-sky-500 to-teal-500 flex items-center justify-center text-white shadow-md shadow-sky-500/20 group-hover:scale-105 transition">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
                Med<span className="text-sky-600">Pulse</span>
              </span>
              <span className="hidden sm:block text-[10px] font-semibold uppercase tracking-wider text-slate-400 -mt-1">
                AI Care & Emergency Network
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 whitespace-nowrap">
            <Link
              to="/"
              className={`hover:text-sky-600 transition ${
                location.pathname === '/' ? 'text-sky-600 font-semibold' : ''
              }`}
            >
              Find Doctors
            </Link>
            <a href="/#specialties" className="hover:text-sky-600 transition">
              Specialties
            </a>
            <a href="/#ai-care" className="hover:text-sky-600 transition">
              Voice AI Triage
            </a>
            <a href="/#emergency-sos" className="hover:text-rose-600 transition">
              Emergency SOS
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {onTriggerSos && profile?.role === 'patient' && (
              <button
                onClick={onTriggerSos}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-rose-500/25 hover:bg-rose-700 transition cursor-pointer"
              >
                <ShieldAlert className="h-4 w-4 animate-pulse" />
                SOS Emergency
              </button>
            )}

            {user && profile ? (
              <>
                <NotificationBell />
                {profile.role === 'doctor' && doctorProfile && (
                  <span
                    className={`hidden lg:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${
                      doctorProfile.is_available
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        doctorProfile.is_available ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                    />
                    {doctorProfile.is_available ? 'Online' : 'Offline'}
                  </span>
                )}
                <Link
                  to={dashboardPath}
                  className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-sky-50 hover:border-sky-200 hover:text-sky-700 transition"
                >
                  {profile.role === 'doctor' ? (
                    <Stethoscope className="h-4 w-4 text-sky-600" />
                  ) : (
                    <UserCircle2 className="h-4 w-4 text-sky-600" />
                  )}
                  <span>{profile.full_name.split(' ')[0]}</span>
                  <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-500 border border-slate-200">
                    {profile.role}
                  </span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to="/auth?mode=login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/auth?mode=register"
                  className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-sky-500/20 hover:bg-sky-700 transition"
                >
                  Get Started
                </Link>
              </div>
            )}

            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden rounded-xl border border-slate-200 p-2 text-slate-700"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-100 bg-white px-4 py-4 space-y-3">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              Find Doctors
            </Link>
            {user && profile ? (
              <>
                <Link
                  to={dashboardPath}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-xl bg-sky-50 px-3 py-2.5 text-sm font-semibold text-sky-700"
                >
                  Open {profile.role.toUpperCase()} Dashboard
                </Link>
                <button
                  onClick={() => {
                    setMobileOpen(false);
                    handleLogout();
                  }}
                  className="w-full text-left rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-semibold text-rose-700"
                >
                  Logout
                </button>
              </>
            ) : (
              <div className="flex gap-2 pt-2">
                <Link
                  to="/auth?mode=login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700"
                >
                  Sign In
                </Link>
                <Link
                  to="/auth?mode=register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        )}
      </header>
    </>
  );
}
