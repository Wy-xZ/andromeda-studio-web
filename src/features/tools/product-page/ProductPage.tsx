import { Suspense, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, ArrowUpRight, Check, ChevronDown } from 'lucide-react';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { MagneticWrap, MotionReveal } from '@/components/motion/MagneticButton';
import { IOS_EASE } from '@/components/motion/iosMotion';
import { scrollAppTo } from '@/components/motion/SmoothScrollProvider';
import { env } from '@/lib/env';
import { getPluginBySlug } from '@/data/plugins';
import { demoRegistry } from '../demos/registry';
import type { ProtonDemoTab } from '../demos/proton/ProtonMiniDemo';

export function ProductPage() {
  const { slug = 'proton' } = useParams();
  const [searchParams] = useSearchParams();
  const { t, i18n } = useTranslation();
  const lang: 'en' | 'es' = i18n.language.startsWith('es') ? 'es' : 'en';
  const isEs = lang === 'es';

  const plugin = getPluginBySlug(slug);
  const [openFaq, setOpenFaq] = useState<string | null>(plugin?.faq[0]?.id ?? null);

  if (!plugin) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-5">
        <h1 className="heading-skywash text-5xl">{t('common.notFoundTitle')}</h1>
        <Link to="/tools" className="btn-pill-ghost">
          {t('nav.tools')}
        </Link>
      </div>
    );
  }

  const DemoComp = demoRegistry[plugin.slug];
  const rawTab = searchParams.get('demo');
  const initialTab: ProtonDemoTab =
    rawTab === '3d' || rawTab === 'camera' || rawTab === 'curves' || rawTab === 'batch'
      ? rawTab
      : '3d';

  const scrollToSection = (id: string) => {
    scrollAppTo(`#${id}`, false);
  };

  return (
    <div className="max-w-[1140px] mx-auto px-5 py-10 md:py-16 space-y-24">
        {/* 1. Centered Product Hero */}
        <section className="text-center max-w-3xl mx-auto space-y-6">
          <p className="text-[13px] font-medium text-mist/75">
            Adobe After Effects · macOS &amp; Windows
          </p>

          <h1 className="font-display text-[52px] sm:text-[68px] md:text-[80px] leading-[1.01] tracking-[-0.02em]">
            <span className="text-white">{plugin.name}</span>{' '}
            <span className="text-fog">
              {isEs ? 'para After Effects' : 'for After Effects'}
            </span>
          </h1>

          <p className="text-[16px] md:text-[18px] text-mist/80 max-w-2xl mx-auto leading-relaxed">
            {plugin.tagline[lang]}
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <MagneticWrap>
              <button
                type="button"
                onClick={() => scrollToSection('mini-demo')}
                className="btn-violet-cta"
              >
                {isEs ? 'Probar Demo Real' : 'Try Live Demo'}
                <ArrowDown className="w-4 h-4" />
              </button>
            </MagneticWrap>
            <MagneticWrap>
              <button
                type="button"
                onClick={() => scrollToSection('licenses')}
                className="btn-pill-ghost"
              >
                {t('proton.ctaPricing')}
              </button>
            </MagneticWrap>
          </div>
        </section>

        {/* 2. Live Embedded Proton Plugin Demo */}
        {DemoComp && (
          <section id="mini-demo" className="scroll-mt-24 space-y-5">
            <h2 className="font-display text-[32px] md:text-[40px] text-white">
              {isEs ? 'Demo' : 'Live'}{' '}
              <span className="text-fog">{isEs ? 'Interactiva' : 'Sandbox'}</span>
            </h2>

            <ErrorBoundary fallbackTitle="Demo unavailable">
              <Suspense
                fallback={
                  <div className="h-[720px] deep-glass-card animate-pulse flex items-center justify-center font-mono text-xs text-fog">
                    {t('common.loading')}
                  </div>
                }
              >
                <DemoComp initialTab={initialTab} />
              </Suspense>
            </ErrorBoundary>
          </section>
        )}

        {/* 3. Capabilities Grid */}
        <section className="space-y-8">
          <h2 className="font-display text-[34px] md:text-[42px] text-white">
            {isEs ? 'Capacidades' : 'Core'}{' '}
            <span className="text-fog">{isEs ? 'Reales' : 'Capabilities'}</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {plugin.capabilities.map((cap, idx) => (
              <MotionReveal key={cap.id} delay={idx * 0.05}>
                <SpotlightCard deep className="p-5 h-full flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <h3 className="font-display text-[21px] text-white leading-tight">
                      {cap.title[lang]}
                    </h3>
                    <p className="text-[13px] text-fog leading-snug">{cap.summary[lang]}</p>
                  </div>

                  <div className="pt-2.5 border-t border-white/[0.07] flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="text-fog/80">{cap.nativeAe[lang]}</span>
                    <span className="text-frost font-medium">{cap.withPlugin[lang]}</span>
                  </div>
                </SpotlightCard>
              </MotionReveal>
            ))}
          </div>
        </section>

        {/* 4. Compatibility & 3-Step Install */}
        <MotionReveal>
          <section className="deep-glass-card p-7 md:p-10 space-y-7">
            <h2 className="font-display text-[32px] md:text-[40px] text-white">
              {isEs ? 'Instalación' : 'Setup'}{' '}
              <span className="text-fog">.zxp</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                ['1.', isEs ? 'Descarga el .zxp' : 'Download .zxp', isEs ? 'Desde tu biblioteca de Gumroad.' : 'From your Gumroad Library.'],
                ['2.', isEs ? 'Arrastra al instalador' : 'Drop into ZXP Installer', 'ZXPInstaller / Anastasiy’s.'],
                ['3.', isEs ? 'Abre en After Effects' : 'Open in After Effects', 'Window → Extensions → Proton.'],
              ].map(([num, title, desc]) => (
                <div
                  key={num}
                  className="p-5 rounded-[16px] bg-white/[0.03] shadow-[inset_0_1px_0_rgba(255,255,255,0.09),inset_0_0_0_1px_rgba(255,255,255,0.06)] space-y-1.5"
                >
                  <span className="font-display text-[20px] text-periwinkle">{num}</span>
                  <h3 className="font-semibold text-[15px] text-white">{title}</h3>
                  <p className="text-[13px] text-fog">{desc}</p>
                </div>
              ))}
            </div>
          </section>
        </MotionReveal>

        {/* 5. Single Pricing Block */}
        <section id="licenses" className="scroll-mt-24 space-y-8">
          <div className="space-y-2">
            <h2 className="font-display text-[38px] md:text-[50px] text-white">
              {isEs ? 'Pago único.' : 'One-time license.'}{' '}
              <span className="text-fog">
                {isEs ? 'Sin suscripciones.' : 'Zero subscriptions.'}
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {plugin.tiers.map((tier) => (
              <SpotlightCard
                key={tier.id}
                deep
                spotlightColor={
                  tier.recommended
                    ? 'rgba(108, 99, 255, 0.22)'
                    : 'rgba(159, 164, 255, 0.14)'
                }
                className="p-7 md:p-9 space-y-5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-[34px] text-white">{tier.name[lang]}</h3>
                  <span className="glass-badge text-[12px]">
                    {tier.devices} PCs
                  </span>
                </div>

                <div className="flex items-baseline gap-2.5">
                  {tier.originalPriceUsd && (
                    <span className="font-display text-[28px] text-fog/70 line-through leading-none">
                      ${tier.originalPriceUsd}
                    </span>
                  )}
                  <span className="font-display text-[54px] text-white leading-none">
                    ${tier.priceUsd}
                  </span>
                  <span className="text-[12px] text-fog">
                    USD · {t('proton.oneTime')}
                  </span>
                </div>

                <ul className="space-y-2.5 text-[14px]">
                  {tier.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 shrink-0 mt-0.5 text-periwinkle" />
                      <span className="text-mist">{h[lang]}</span>
                    </li>
                  ))}
                </ul>
              </SpotlightCard>
            ))}
          </div>

          {/* Single unified purchase button below license comparison */}
          <div className="pt-2 flex flex-col items-center gap-3 text-center">
            <MagneticWrap>
              <a
                href={env.VITE_GUMROAD_PROTON_URL}
                target="_blank"
                rel="noreferrer"
                className="btn-violet-cta !px-8 !py-3.5 !text-[14.5px]"
              >
                {isEs ? 'Adquirir Proton en Gumroad' : 'Get Proton on Gumroad'}
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </MagneticWrap>
            <p className="font-mono text-[11px] text-fog">
              {isEs
                ? 'Elige tu plan (Personal 2 PCs o Studio 5 PCs) directamente en Gumroad.'
                : 'Select your tier (Personal 2 PCs or Studio 5 PCs) directly on Gumroad.'}
            </p>
          </div>
        </section>

        {/* 6. Technical FAQ */}
        <section className="space-y-6 max-w-3xl">
          <h2 className="font-display text-[34px] md:text-[42px] text-white">FAQ</h2>
          <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {plugin.faq.map((item) => {
              const isOpen = openFaq === item.id;
              return (
                <div key={item.id} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : item.id)}
                    className="w-full flex items-center justify-between gap-4 text-left py-1"
                    aria-expanded={isOpen}
                  >
                    <span className="font-medium text-[15px] md:text-[16px] text-white">
                      {item.question[lang]}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-fog transition-transform duration-300 ${
                        isOpen ? 'rotate-180 text-white' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.34, ease: IOS_EASE }}
                        className="overflow-hidden"
                      >
                        <p className="pt-3 pr-8 text-[14px] text-mist/80 leading-relaxed">
                          {item.answer[lang]}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>
      </div>
  );
}
