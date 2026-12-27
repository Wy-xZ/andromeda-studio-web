import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

const PROTON_BRIDGE_STORAGE_KEY = 'andromeda_proton_oauth_bridge';
const PROTON_BRIDGE_TTL_MS = 10 * 60 * 1000;

interface ProtonBridgePayload {
  port: number;
  state: string;
  ts: number;
}

// Module-level deduplication so React StrictMode double-effects NEVER exchange the same PKCE code twice
const inFlightCodeExchanges = new Map<string, Promise<Session | null>>();

function exchangeCodeOnce(code: string): Promise<Session | null> {
  const existing = inFlightCodeExchanges.get(code);
  if (existing) return existing;

  const promise = (async () => {
    const { data: current } = await supabase.auth.getSession();
    if (current.session?.access_token) {
      return current.session;
    }

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (data?.session?.access_token) {
      return data.session;
    }

    // Fallback check in case session became active concurrently
    const { data: after } = await supabase.auth.getSession();
    if (after.session?.access_token) {
      return after.session;
    }

    if (error) {
      throw new Error(error.message);
    }
    return null;
  })();

  inFlightCodeExchanges.set(code, promise);
  return promise;
}

function parseProtonPort(raw: string | null): number | null {
  if (!raw || !/^\d{5}$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 48900 || n > 49000) return null;
  return n;
}

function parseProtonState(raw: string | null): string | null {
  if (!raw || !/^[a-zA-Z0-9_-]{12,128}$/.test(raw)) return null;
  return raw;
}

function parseBridgeJson(raw: string | null): ProtonBridgePayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ProtonBridgePayload>;
    if (
      typeof parsed.port === 'number' &&
      parsed.port >= 48900 &&
      parsed.port <= 49000 &&
      typeof parsed.state === 'string' &&
      /^[a-zA-Z0-9_-]{12,128}$/.test(parsed.state) &&
      typeof parsed.ts === 'number' &&
      Date.now() - parsed.ts < PROTON_BRIDGE_TTL_MS
    ) {
      return { port: parsed.port, state: parsed.state, ts: parsed.ts };
    }
  } catch {
    // ignore malformed storage entry
  }
  return null;
}

function readStoredBridge(): ProtonBridgePayload | null {
  try {
    const fromLocal = parseBridgeJson(localStorage.getItem(PROTON_BRIDGE_STORAGE_KEY));
    if (fromLocal) return fromLocal;
    localStorage.removeItem(PROTON_BRIDGE_STORAGE_KEY);
  } catch {
    // ignore
  }
  try {
    const fromSession = parseBridgeJson(sessionStorage.getItem(PROTON_BRIDGE_STORAGE_KEY));
    if (fromSession) return fromSession;
    sessionStorage.removeItem(PROTON_BRIDGE_STORAGE_KEY);
  } catch {
    // ignore
  }
  return null;
}

function saveStoredBridge(port: number, state: string) {
  const encoded = JSON.stringify({ port, state, ts: Date.now() });
  try {
    localStorage.setItem(PROTON_BRIDGE_STORAGE_KEY, encoded);
  } catch {
    // ignore
  }
  try {
    sessionStorage.setItem(PROTON_BRIDGE_STORAGE_KEY, encoded);
  } catch {
    // ignore
  }
}

function clearStoredBridge() {
  try {
    localStorage.removeItem(PROTON_BRIDGE_STORAGE_KEY);
  } catch {
    // ignore
  }
  try {
    sessionStorage.removeItem(PROTON_BRIDGE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function buildProtonCallbackUrl(bridge: ProtonBridgePayload, session: Session): string {
  const expiresIn =
    typeof session.expires_in === 'number' && session.expires_in > 0
      ? session.expires_in
      : session.expires_at
        ? Math.max(60, Math.round(session.expires_at - Date.now() / 1000))
        : 3600;

  const hash = new URLSearchParams();
  hash.set('access_token', session.access_token);
  if (session.refresh_token) hash.set('refresh_token', session.refresh_token);
  if (session.provider_token) hash.set('provider_token', session.provider_token);
  hash.set('expires_in', String(expiresIn));
  hash.set('state', bridge.state);
  return `http://127.0.0.1:${bridge.port}/callback#${hash.toString()}`;
}

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusTitle, setStatusTitle] = useState('Connecting your Discord…');
  const [statusDesc, setStatusDesc] = useState(
    'Syncing your Andromeda Studio session and cloud profile.',
  );
  const [protonRedirectUrl, setProtonRedirectUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const nextPath = searchParams.get('next') || '/account';
    const safeNext = nextPath.startsWith('/') ? nextPath : '/account';

    const urlPort = parseProtonPort(searchParams.get('proton_port'));
    const urlState = parseProtonState(searchParams.get('proton_state'));
    const startOAuth = searchParams.get('start_oauth') === '1';
    const forceReauth = searchParams.get('force_reauth') === '1';

    let bridge: ProtonBridgePayload | null = null;
    if (urlPort && urlState) {
      bridge = { port: urlPort, state: urlState, ts: Date.now() };
      saveStoredBridge(urlPort, urlState);
    } else {
      bridge = readStoredBridge();
    }

    function handoffToProton(targetBridge: ProtonBridgePayload, session: Session) {
      clearStoredBridge();
      const targetUrl = buildProtonCallbackUrl(targetBridge, session);
      if (active) {
        setStatusTitle('Transferring session to Proton…');
        setStatusDesc(
          'Your Discord account is authenticated. Redirecting securely back to After Effects.',
        );
        setProtonRedirectUrl(targetUrl);
      }
      window.location.replace(targetUrl);
    }

    async function completeAuth() {
      const errParam = searchParams.get('error_description') || searchParams.get('error');
      if (errParam) {
        clearStoredBridge();
        if (active) setErrorMsg(errParam);
        return;
      }

      // Case 1: Proton initiated OAuth via Website bridge
      if (startOAuth && bridge) {
        if (!forceReauth) {
          const { data: existing } = await supabase.auth.getSession();
          if (existing.session?.access_token) {
            const { data: refreshed } = await supabase.auth.refreshSession();
            const freshSession = refreshed?.session ?? existing.session;
            if (freshSession?.access_token) {
              handoffToProton(bridge, freshSession);
              return;
            }
          }
        }

        if (active) {
          setStatusTitle('Opening Discord authorization…');
          setStatusDesc('Sign in with Discord to link your Andromeda Studio account with Proton.');
        }
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'discord',
          options: {
            redirectTo: `${window.location.origin}/auth/callback`,
            scopes: 'identify email guilds guilds.members.read guilds.join',
          },
        });
        if (error && active) {
          clearStoredBridge();
          setErrorMsg(error.message);
        }
        return;
      }

      // Case 2: Returning from Discord OAuth (either for Proton bridge or Website portal)
      try {
        const code = searchParams.get('code');
        let session: Session | null = null;

        if (code) {
          session = await exchangeCodeOnce(code);
        } else {
          // Support implicit hash fallback if ever redirected with #access_token=...
          const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
          const hashAccess = hashParams.get('access_token');
          const hashRefresh = hashParams.get('refresh_token');
          if (hashAccess && hashRefresh) {
            const { data } = await supabase.auth.setSession({
              access_token: hashAccess,
              refresh_token: hashRefresh,
            });
            session = data.session ?? null;
          } else {
            const { data } = await supabase.auth.getSession();
            session = data.session ?? null;
          }
        }

        if (bridge) {
          if (session?.access_token) {
            handoffToProton(bridge, session);
            return;
          }
          clearStoredBridge();
          if (active) {
            setErrorMsg('No active Discord session was returned. Please try again from Proton.');
          }
          return;
        }

        if (active) {
          navigate(safeNext, { replace: true });
        }
      } catch (err) {
        clearStoredBridge();
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Discord authentication failed.');
        }
      }
    }

    void completeAuth();
    return () => {
      active = false;
    };
  }, [navigate, searchParams]);

  return (
    <main className="min-h-screen bg-sand text-ink flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-[16px] bg-panel border border-ink/12 p-8 text-center space-y-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-brick">
          DISCORD OAUTH · ANDROMEDA CLOUD
        </p>
        {errorMsg ? (
          <>
            <h1 className="font-editorial text-4xl">Authentication interrupted</h1>
            <p className="text-[14px] text-ink/75">{errorMsg}</p>
            <button
              type="button"
              onClick={() => navigate('/account', { replace: true })}
              className="btn-pill-ghost"
            >
              Return to Portal
            </button>
          </>
        ) : (
          <>
            <h1 className="font-editorial text-4xl">{statusTitle}</h1>
            <p className="text-[14px] text-ink/70">{statusDesc}</p>
            {protonRedirectUrl ? (
              <div className="pt-2 space-y-2">
                <a href={protonRedirectUrl} className="btn-pill-primary inline-flex">
                  Complete Connection in Proton
                </a>
                <p className="text-[12px] text-ink/55">
                  If After Effects did not update automatically, click the button above.
                </p>
              </div>
            ) : null}
          </>
        )}
      </div>
    </main>
  );
}
