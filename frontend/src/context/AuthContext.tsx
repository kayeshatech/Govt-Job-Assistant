import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { StudentProfile } from '../types/student';
import { studentService } from '../api/studentService';
import { setAccessToken } from '../api/client';
import supabase, { getSupabase } from '../api/supabase';
import { ROUTES } from '../config/routes';

interface AuthContextType {
  isAuthenticated: boolean;
  user: StudentProfile | null;
  login: (email: string, password: string) => Promise<void>;
  registerAccount: (fullName: string, email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  updateProfile: (profile: Partial<StudentProfile>) => Promise<void>;
  isLoading: boolean;
  profileError: boolean;
  retryProfile: () => void;
  isRecovering: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [profileError, setProfileError] = useState(false);
  const [profileAttempt, setProfileAttempt] = useState(0);
  const [isRecovering, setIsRecovering] = useState(false);
  const accountId = session?.user.id;
  const user = profile?.id === accountId ? profile : null;

  useEffect(() => {
    for (const key of ['govexa_auth_token', 'govexa_student_profile', 'govexa_saved_applications']) {
      localStorage.removeItem(key);
    }
    const listener = supabase?.auth.onAuthStateChange((event, nextSession) => {
      setAccessToken(nextSession?.access_token);
      setSession(nextSession);
      if (event === 'SIGNED_OUT') {
        setProfile(null);
        setIsRecovering(false);
      }
      if (event === 'PASSWORD_RECOVERY') setIsRecovering(true);
    });
    return () => listener?.data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setProfileError(false);
    if (!accountId || isRecovering) return;
    let active = true;
    studentService.fetchProfileFromApi().then((nextProfile) => {
      if (active) setProfile(nextProfile);
    }).catch(() => {
      if (active) setProfileError(true);
    });
    return () => { active = false; };
  }, [accountId, isRecovering, profileAttempt]);

  const login = async (email: string, password: string) => {
    const { error } = await getSupabase().auth.signInWithPassword({ email, password });
    if (error) throw error;
    setProfileError(false);
    setProfileAttempt((attempt) => attempt + 1);
  };

  const registerAccount = async (fullName: string, email: string, password: string) => {
    const { data, error } = await getSupabase().auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: window.location.origin + ROUTES.ONBOARDING,
      },
    });
    if (error) throw error;
    return Boolean(data.session);
  };

  const logout = async () => {
    const { error } = await getSupabase().auth.signOut({ scope: 'local' });
    if (error) throw error;
  };

  const updateProfile = async (changes: Partial<StudentProfile>) => {
    const updated = await studentService.updateProfile(changes);
    setProfile((current) => current?.id === updated.id ? updated : current);
  };

  return (
    <AuthContext.Provider value={{
      user: isRecovering ? null : user,
      isAuthenticated: Boolean(user) && !isRecovering,
      isLoading: session === undefined || Boolean(accountId && !user && !profileError && !isRecovering),
      profileError,
      retryProfile: () => setProfileAttempt((attempt) => attempt + 1),
      isRecovering,
      login,
      registerAccount,
      logout,
      updateProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
