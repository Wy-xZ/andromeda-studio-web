import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export interface AndromedaUser {
  id: string;
  email: string;
  discordId: string;
  discordHandle: string;
  displayName: string;
  avatarUrl: string;
  providerToken: string | null;
}

interface AuthContextValue {
  session: Session | null;
  user: AndromedaUser | null;
  loading: boolean;
  signInWithDiscord: (redirectPath?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapSupabaseUser(u: User | null, providerToken: string | null): AndromedaUser | null {
  if (!u) return null;
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
  const customClaims = (meta.custom_claims ?? {}) as Record<string, unknown>;
  const identity = Array.isArray(u.identities) ? u.identities[0] : undefined;

  const displayName = String(
    customClaims.global_name ??
      meta.full_name ??
      meta.name ??
      meta.preferred_username ??
      u.email?.split('@')[0] ??
      'Creator',
  );
  const discordHandle = String(meta.name ?? meta.preferred_username ?? displayName);
  const avatarUrl = String(meta.avatar_url ?? meta.picture ?? '');
  const discordId = String(meta.provider_id ?? meta.sub ?? identity?.id ?? '');

  return {
    id: u.id,
    email: u.email ?? '',
    discordId,
    discordHandle,
    displayName,
    avatarUrl,
    providerToken,
  };
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session ?? null);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const authValue = useMemo<AuthContextValue>(
    () => ({
      session,
      user: mapSupabaseUser(session?.user ?? null, session?.provider_token ?? null),
      loading,
      signInWithDiscord: async (redirectPath = '/account') => {
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectPath)}`;
        await supabase.auth.signInWithOAuth({
          provider: 'discord',
          options: {
            redirectTo,
            scopes: 'identify email guilds guilds.members.read',
          },
        });
      },
      signOut: async () => {
        await supabase.auth.signOut();
      },
    }),
    [session, loading],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
    </QueryClientProvider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AppProviders');
  return ctx;
}
