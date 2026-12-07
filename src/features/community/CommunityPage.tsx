import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Download, ExternalLink } from 'lucide-react';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { MagneticWrap, MotionReveal } from '@/components/motion/MagneticButton';
import { fetchCommunityPresets, recordCommunityPresetDownload } from '@/lib/api';
import { env } from '@/lib/env';
import type { CommunityPreset } from '@/types/database.types';

export function CommunityPage() {
  const { t, i18n } = useTranslation();
  const isEs = i18n.language.startsWith('es');

  const { data: presets, isLoading } = useQuery({
    queryKey: ['community-presets'],
    queryFn: fetchCommunityPresets,
  });

  const handleDownload = async (preset: CommunityPreset) => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            schema: 'andromeda.proton.preset',
            version: '1.0',
            name: preset.name,
            author: preset.author_name,
            category: preset.category,
            data: preset.preset_data,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${preset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.proton.json`;
    a.click();
    URL.revokeObjectURL(url);
    void recordCommunityPresetDownload(preset.id);
  };

  return (
    <div className="max-w-[1140px] mx-auto px-5 py-10 md:py-16 space-y-14">
        <MotionReveal>
          <SpotlightCard deep className="p-8 md:p-11">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-3">
                <h1 className="font-display text-[44px] md:text-[58px] leading-[1.02]">
                  <span className="text-white">Discord</span>{' '}
                  <span className="text-fog">{isEs ? 'Comunidad' : 'Community'}</span>
                </h1>
                <p className="text-[15.5px] text-mist/80 max-w-xl">
                  {isEs
                    ? 'Soporte directo, gestión de dispositivos y presets `.proton.json`.'
                    : 'Direct support, device commands and shared `.proton.json` presets.'}
                </p>
              </div>
              <div className="lg:col-span-4 flex lg:justify-end">
                <MagneticWrap>
                  <a
                    href={env.VITE_DISCORD_INVITE_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-violet-cta"
                  >
                    {t('community.joinDiscord')} <ExternalLink className="w-4 h-4" />
                  </a>
                </MagneticWrap>
              </div>
            </div>
          </SpotlightCard>
        </MotionReveal>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            ['/activar & /dispositivos', isEs ? 'Activa tu licencia y gestiona tus PCs en Discord.' : 'Verify keys and unlink workstations inside Discord.'],
            ['/mis-presets', isEs ? 'Exporta tus presets de Proton sincronizados en la nube.' : 'Export synced Proton cloud presets directly to Discord.'],
            ['/reportar-bug', isEs ? 'Reportes conectados en vivo al foro de soporte.' : 'Reports synced live with the Discord bug forum.'],
          ].map(([title, desc], idx) => (
            <MotionReveal key={title} delay={idx * 0.06}>
              <SpotlightCard className="p-6 h-full space-y-2">
                <p className="font-mono text-[12px] text-blueprint font-medium">{title}</p>
                <p className="text-[14px] text-fog leading-relaxed">{desc}</p>
              </SpotlightCard>
            </MotionReveal>
          ))}
        </section>

        <section className="space-y-5">
          <h2 className="font-display text-[32px] text-white">{t('community.presetsTitle')}</h2>
          {isLoading ? (
            <p className="font-mono text-xs text-fog">{t('common.loading')}</p>
          ) : !presets || presets.length === 0 ? (
            <div className="deep-glass-card p-7 text-[14px] text-fog">
              {t('community.presetsEmpty')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {presets.map((preset) => (
                <SpotlightCard key={preset.id} deep className="p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <span className="glass-badge font-mono text-[10px] uppercase">
                      {preset.category}
                    </span>
                    <h3 className="font-display text-[26px] text-white">{preset.name}</h3>
                    <p className="text-[13px] text-fog">{preset.description || 'Proton preset'}</p>
                    <p className="font-mono text-[11px] text-fog/80">
                      {preset.author_name} · {preset.downloads}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDownload(preset)}
                    className="btn-pill-ghost !text-[12px]"
                  >
                    <Download className="w-3.5 h-3.5" /> {t('community.downloadPreset')}
                  </button>
                </SpotlightCard>
              ))}
            </div>
          )}
        </section>
      </div>
  );
}
