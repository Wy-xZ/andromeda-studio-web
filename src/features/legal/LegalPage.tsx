import { useParams } from 'react-router-dom';

const LEGAL_DOCS: Record<string, { title: string; updated: string; paragraphs: string[] }> = {
  terms: {
    title: 'License Terms',
    updated: 'December 2026',
    paragraphs: [
      'Andromeda Studio grants a non-transferable, perpetual license to use Proton according to your Gumroad tier: Personal (up to 2 machines) or Studio (up to 5 workstations).',
      'Redistribution, sharing keys publicly, or bypassing activation is prohibited and may result in revocation.',
      'Reinstalling on the same machine never consumes an extra seat. Hardware unlinking is available via /account or Discord (up to 3 unlinks per 30 days).',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'December 2026',
    paragraphs: [
      'Signing in with Discord via Supabase Auth stores only your Discord ID, username, avatar URL and optional email to sync presets and verify your server role.',
      'Machine activation stores an anonymized SHA-256 hardware hash (`PTN-...`) and basic OS metadata to enforce seat limits.',
      'We never sell personal data. Payments are handled by Gumroad.',
    ],
  },
  refunds: {
    title: 'Refund Policy',
    updated: 'December 2026',
    paragraphs: [
      'Refunds for digital .zxp software are reviewed case-by-case if Proton fails to run on a supported After Effects version (CC 2018–2026) and support cannot resolve it.',
      'Any Gumroad refund or dispute automatically revokes active seats and removes the Discord customer role.',
    ],
  },
};

export function LegalPage() {
  const { doc = 'terms' } = useParams();
  const content = LEGAL_DOCS[doc] ?? LEGAL_DOCS.terms;

  return (
    <article className="max-w-3xl mx-auto px-5 py-12 md:py-16">
        <div className="deep-glass-card p-8 md:p-11 space-y-7">
          <header className="space-y-2 border-b border-white/[0.08] pb-5">
            <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-fog">
              ANDROMEDA STUDIO · {content.updated}
            </p>
            <h1 className="font-display text-[42px] md:text-[52px] text-white">{content.title}</h1>
          </header>

          <div className="space-y-4 text-[14.5px] text-mist/85 leading-relaxed">
            {content.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </div>
    </article>
  );
}
