import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, ExternalLink } from 'lucide-react';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { MagneticWrap, MotionReveal } from '@/components/motion/MagneticButton';
import { pluginsRegistry } from '@/data/plugins';
import { env } from '@/lib/env';

export function ToolsCatalogPage() {
  const { i18n } = useTranslation();
  const lang: 'en' | 'es' = i18n.language.startsWith('es') ? 'es' : 'en';
  const isEs = lang === 'es';

  return (
    <div className="max-w-[960px] mx-auto px-5 py-12 md:py-20 space-y-12">
      <MotionReveal className="text-center max-w-xl mx-auto space-y-2.5">
        <h1 className="font-display text-[46px] md:text-[58px] leading-[1.02]">
          <span className="text-white">{isEs ? 'Nuestras' : 'Our'}</span>{' '}
          <span className="text-fog">Tools</span>
        </h1>
        <p className="text-[15px] text-mist/80">
          {isEs
            ? 'Extensiones nativas para After Effects.'
            : 'Native extensions built for After Effects.'}
        </p>
      </MotionReveal>

      <section className="max-w-[740px] mx-auto space-y-5">
        {pluginsRegistry.map((plugin) => (
          <MotionReveal key={plugin.id}>
            <SpotlightCard deep className="p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row items-center gap-6">
                {/* Square uncropped Proton Thumbnail */}
                <Link
                  to={`/tools/${plugin.slug}`}
                  className="w-[210px] h-[210px] sm:w-[220px] sm:h-[220px] shrink-0 rounded-[16px] overflow-hidden bg-black/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),inset_0_0_0_1px_rgba(255,255,255,0.08)] flex items-center justify-center"
                >
                  <img
                    src="/proton-miniatura.png"
                    alt="Proton"
                    className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                  />
                </Link>

                {/* Compact Info & Direct Actions */}
                <div className="flex-1 min-w-0 space-y-3.5 text-center sm:text-left">
                  <p className="text-[12.5px] font-medium text-mist/70">
                    {isEs
                      ? 'After Effects · Win & Mac · Desde $9 USD'
                      : 'After Effects · Win & Mac · From $9 USD'}
                  </p>

                  <h2 className="font-display text-[40px] md:text-[46px] text-white leading-none">
                    {plugin.name}
                  </h2>

                  <p className="text-[14px] text-mist/85 leading-relaxed">
                    {plugin.tagline[lang]}
                  </p>

                  <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                    <MagneticWrap>
                      <Link to={`/tools/${plugin.slug}`} className="btn-pill-ghost !py-2 !px-4 !text-[13px]">
                        {isEs ? 'Demo y Detalles' : 'Demo & Details'}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </MagneticWrap>
                    <MagneticWrap>
                      <a
                        href={env.VITE_GUMROAD_PROTON_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-violet-cta !py-2 !px-4 !text-[13px]"
                      >
                        {isEs ? 'Adquirir' : 'Get Proton'}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </MagneticWrap>
                  </div>
                </div>
              </div>
            </SpotlightCard>
          </MotionReveal>
        ))}
      </section>
    </div>
  );
}
