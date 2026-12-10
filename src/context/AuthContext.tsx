import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { DoctorProfile, HealthPassport, Profile } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  doctorProfile: DoctorProfile | null;
  healthPassport: HealthPassport | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<Profile | null>;
  signOut: () => Promise<void>;
  toggleDoctorAvailability: (available: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [doctorProfile, setDoctorProfile] = useState<DoctorProfile | null>(null);
  const [healthPassport, setHealthPassport] = useState<HealthPassport | null>(null);
  const [loading, setLoading] = useState(true);

  const loadRoleContext = useCallback(async (uid: string, markDoctorOnline = false) => {
    const { data: prof, error: profErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .single();

    if (profErr || !prof) {
      setProfile(null);
      setDoctorProfile(null);
      setHealthPassport(null);
      return null;
    }

    const typedProfile = prof as Profile;
    setProfile(typedProfile);

    if (typedProfile.role === 'doctor') {
      setHealthPassport(null);
      const { data: doc } = await supabase
        .from('doctor_profiles')
        .select('*')
        .eq('id', uid)
        .single();

      if (doc) {
        let typedDoc = doc as DoctorProfile;
        if (markDoctorOnline && typedDoc.verification_status === 'approved' && !typedDoc.is_available) {
          const { data: updatedDoc } = await supabase
            .from('doctor_profiles')
            .update({ is_available: true })
            .eq('id', uid)
            .select('*')
            .single();
          if (updatedDoc) {
            typedDoc = updatedDoc as DoctorProfile;
          }
        }
        setDoctorProfile(typedDoc);
      }
    } else if (typedProfile.role === 'patient') {
      setDoctorProfile(null);
      const { data: hp } = await supabase
        .from('health_passports')
        .select('*')
        .eq('patient_id', uid)
        .maybeSingle();
      setHealthPassport((hp as HealthPassport | null) ?? null);
    } else {
      setDoctorProfile(null);
      setHealthPassport(null);
    }

    return typedProfile;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!isSupabaseConfigured || !user?.id) return;
    await loadRoleContext(user.id, false);
  }, [loadRoleContext, user?.id]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        await loadRoleContext(data.session.user.id, false);
      }
      if (mounted) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        await loadRoleContext(nextSession.user.id, event === 'SIGNED_IN');
      } else {
        setProfile(null);
        setDoctorProfile(null);
        setHealthPassport(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadRoleContext]);

  // Realtime sync for the signed-in doctor's own verification/availability status
  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id || profile?.role !== 'doctor') return;

    const channel = supabase
      .channel(`doctor-self-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'doctor_profiles',
          filter: `id=eq.${user.id}`,
        },
        (payload) => {
          setDoctorProfile(payload.new as DoctorProfile);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile?.role, user?.id]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<Profile | null> => {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.user) return null;
      return loadRoleContext(data.user.id, true);
    },
    [loadRoleContext]
  );

  const signOut = useCallback(async () => {
    try {
      if (profile?.role === 'doctor' && user?.id && doctorProfile?.is_available) {
        await supabase
          .from('doctor_profiles')
          .update({ is_available: false })
          .eq('id', user.id);
      }
    } finally {
      await supabase.auth.signOut();
      setSession(null);
      setUser(null);
      setProfile(null);
      setDoctorProfile(null);
      setHealthPassport(null);
    }
  }, [doctorProfile?.is_available, profile?.role, user?.id]);

  const toggleDoctorAvailability = useCallback(
    async (available: boolean) => {
      if (!user?.id || profile?.role !== 'doctor') return;
      if (available && doctorProfile?.verification_status !== 'approved') {
        throw new Error('Your doctor account must be verified by an Admin before going online.');
      }
      const { data, error } = await supabase
        .from('doctor_profiles')
        .update({ is_available: available })
        .eq('id', user.id)
        .select('*')
        .single();
      if (error) throw error;
      if (data) setDoctorProfile(data as DoctorProfile);
    },
    [doctorProfile?.verification_status, profile?.role, user?.id]
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        doctorProfile,
        healthPassport,
        loading,
        refreshProfile,
        signIn,
        signOut,
        toggleDoctorAvailability,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
