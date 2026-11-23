import { isSupabaseConfigured, supabase } from '../lib/supabase';

const DEMO_AUTH_KEY = 'aivan_automations_demo_admin_session';

export interface AdminUser {
  email: string;
  mode: 'supabase' | 'demo';
}

export async function getAdminUser(): Promise<AdminUser | null> {
  if (!isSupabaseConfigured || !supabase) {
    const raw = localStorage.getItem(DEMO_AUTH_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AdminUser;
    } catch {
      return null;
    }
  }

  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.user?.email) {
    return null;
  }
  return {
    email: data.session.user.email,
    mode: 'supabase',
  };
}

export async function signInAdmin(email: string, password: string): Promise<AdminUser> {
  if (!isSupabaseConfigured || !supabase) {
    if (!email.trim() || password.length < 4) {
      throw new Error('Enter any email and a password of at least 4 characters for Local Demo Mode.');
    }
    const demoUser: AdminUser = { email: email.trim(), mode: 'demo' };
    localStorage.setItem(DEMO_AUTH_KEY, JSON.stringify(demoUser));
    return demoUser;
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error || !data.user?.email) {
    throw new Error(error?.message || 'Invalid email or password.');
  }

  return {
    email: data.user.email,
    mode: 'supabase',
  };
}

export async function signOutAdmin(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    localStorage.removeItem(DEMO_AUTH_KEY);
    return;
  }
  await supabase.auth.signOut();
}

export function subscribeAuthChanges(callback: (user: AdminUser | null) => void): () => void {
  if (!isSupabaseConfigured || !supabase) {
    return () => {};
  }

  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    if (session?.user?.email) {
      callback({ email: session.user.email, mode: 'supabase' });
    } else {
      callback(null);
    }
  });

  return () => {
    data.subscription.unsubscribe();
  };
}
