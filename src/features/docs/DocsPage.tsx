import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { MotionReveal } from '@/components/motion/MagneticButton';
import { IOS_EASE, IOS_SPRING_SNAPPY } from '@/components/motion/iosMotion';
import { docSections } from '@/data/docs/guides';
import { fetchPluginReleases } from '@/lib/api';

export function DocsPage() {
  const { section } = useParams();
  const { t, i18n } = useTranslation();
  const lang: 'en' | 'es' = i18n.language.startsWith('es') ? 'es' : 'en';
  const isEs = lang === 'es';

  const activeDoc = docSections.find((s) => s.slug === section) ?? docSections[0];

  const { data: releases } = useQuery({
    queryKey: ['plugin-releases'],
    queryFn: fetchPluginReleases,
  });

  return (
    <div className="max-w-[1140px] mx-auto px-5 py-10 md:py-16 space-y-12">
        <MotionReveal className="text-center max-w-2xl mx-auto space-y-3">
          <h1 className="font-display text-[46px] md:text-[60px] leading-[1.02]">
            <span className="text-white">{isEs ? 'Guías y' : 'Docs &'}</span>{' '}
            <span className="text-fog">Changelog</span>
          </h1>
          <p className="text-[15px] text-mist/80">
            {isEs ? 'Instalación .zxp, licencias y sincronización.' : '.zxp setup, licensing and cloud sync.'}
          </p>
        </MotionReveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-4 deep-glass-card p-3 space-y-1">
            {docSections.map((doc) => {
              const isCurrent = doc.slug === activeDoc.slug;
              return (
                <Link
                  key={doc.slug}
                  to={`/docs/${doc.slug}`}
                  className={`relative block px-4 py-3 rounded-[14px] transition-colors ${
                    isCurrent ? 'text-white' : 'text-fog hover:text-frost'
                  }`}
                >
                  {isCurrent && (
                    <motion.span
                      layoutId="docs-active-nav"
                      transition={IOS_SPRING_SNAPPY}
                      className="absolute inset-0 rounded-[14px] quantix-nav-active"
                    />
                  )}
                  <span className="relative z-10 block">
                    <span className="text-[14px] font-semibold block">{doc.title[lang]}</span>
                    <span className="text-[12px] text-fog mt-0.5 block">{doc.summary[lang]}</span>
                  </span>
                </Link>
              );
            })}
          </aside>

          <div className="lg:col-span-8 space-y-6">
            <motion.article
              key={activeDoc.slug}
              initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.36, ease: IOS_EASE }}
              className="deep-glass-card p-7 md:p-9 space-y-7"
            >
              <div className="space-y-1.5 border-b border-white/[0.08] pb-5">
                <h2 className="font-display text-[32px] md:text-[40px] text-white">
                  {activeDoc.title[lang]}
                </h2>
                <p className="text-[14.5px] text-fog">{activeDoc.summary[lang]}</p>
              </div>

              <div className="space-y-6">
                {activeDoc.steps.map((step, i) => (
                  <div key={i} className="space-y-2">
                    <h3 className="font-semibold text-[15.5px] text-white">{step.heading[lang]}</h3>
                    <p className="text-[14px] text-mist/85 leading-relaxed">{step.body[lang]}</p>
                    {step.code && (
                      <pre className="p-3.5 rounded-[12px] bg-black/50 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] text-blueprint font-mono text-[12px] overflow-x-auto">
                        {step.code}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            </motion.article>

            <section className="deep-glass-card p-7 md:p-9 space-y-4">
              <h2 className="font-display text-[28px] text-white">{t('docs.changelogTitle')}</h2>
              <div className="space-y-2.5">
                {(releases ?? []).map((rel) => (
                  <div
                    key={rel.plugin_id}
                    className="p-4 rounded-[14px] bg-white/[0.03] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.07)] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-[14.5px] uppercase tracking-wide text-white">
                        {rel.plugin_id}{' '}
                        <span className="text-blueprint font-mono text-[12px] ml-1">
                          v{rel.latest_version}
                        </span>
                      </p>
                      <p className="text-[13px] text-fog mt-0.5">
                        {rel.release_notes || 'Stable release'}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-fog">
                      {new Date(rel.updated_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
  );
}
