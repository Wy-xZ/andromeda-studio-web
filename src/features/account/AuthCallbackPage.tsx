import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/lib/supabase';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const nextPath = searchParams.get('next') || '/account';
    const safeNext = nextPath.startsWith('/') ? nextPath : '/account';

    async function completeAuth() {
      const errParam = searchParams.get('error_description') || searchParams.get('error');
      if (errParam) {
        if (active) setErrorMsg(errParam);
        return;
      }

      const code = searchParams.get('code');
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          if (active) setErrorMsg(error.message);
          return;
        }
      } else {
        await supabase.auth.getSession();
      }

      if (active) {
        navigate(safeNext, { replace: true });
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
            <h1 className="font-editorial text-4xl">Connecting your Discord…</h1>
            <p className="text-[14px] text-ink/70">
              Syncing your Andromeda Studio session and cloud profile.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
