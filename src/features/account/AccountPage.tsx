import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  KeyRound,
  Laptop,
  Cloud,
  RefreshCw,
  Bug,
  Download,
  Trash2,
  Upload,
  Copy,
  Check,
  LogOut,
  ExternalLink,
} from 'lucide-react';
import { IOS_EASE, IOS_SPRING_SNAPPY } from '@/components/motion/iosMotion';
import { useAuth } from '@/app/providers';
import { env } from '@/lib/env';
import {
  enqueueDiscordRoleSync,
  fetchMyBugReports,
  fetchMyLicenseSeats,
  fetchPluginRelease,
  fetchUserConfig,
  saveCloudPresets,
  submitWebBugReport,
  unlinkDevice,
} from '@/lib/api';
import type { CloudPresetItem } from '@/types/database.types';

type AccountTab = 'licenses' | 'devices' | 'presets' | 'discord' | 'support';

export function AccountPage() {
  const { t, i18n } = useTranslation();
  const isEs = i18n.language.startsWith('es');
  const { user, loading, signInWithDiscord, signOut } = useAuth();
  const qc = useQueryClient();

  const [tab, setTab] = useState<AccountTab>('licenses');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [copiedDiag, setCopiedDiag] = useState(false);

  const [bugType, setBugType] = useState<'bug' | 'feature' | 'plugin_idea'>('bug');
  const [bugAe, setBugAe] = useState('After Effects 2025');
  const [bugOs, setBugOs] = useState('Windows 11');
  const [bugTitle, setBugTitle] = useState('');
  const [bugDesc, setBugDesc] = useState('');
  const [bugSaved, setBugSaved] = useState<string | null>(null);

  const { data: userConfig } = useQuery({
    queryKey: ['user-config', user?.id],
    queryFn: () => fetchUserConfig(user!.id),
    enabled: Boolean(user),
  });

  const { data: release } = useQuery({
    queryKey: ['plugin-release', 'proton'],
    queryFn: () => fetchPluginRelease('proton'),
  });

  const { data: seats = [], isLoading: loadingSeats } = useQuery({
    queryKey: ['license-seats', user?.id, 'proton'],
    queryFn: () => fetchMyLicenseSeats('proton'),
    enabled: Boolean(user),
  });

  const { data: bugReports = [] } = useQuery({
    queryKey: ['my-bug-reports', user?.id],
    queryFn: () => fetchMyBugReports(user!.id),
    enabled: Boolean(user),
  });

  const protonLicense = userConfig?.shared_profile?.licenses?.proton;
  const maxDevices = protonLicense?.maxDevices ?? seats[0]?.max_devices ?? 2;
  const maskedKey = protonLicense?.key ? `••••-••••-${protonLicense.key.slice(-4)}` : null;

  const cloudPresets: CloudPresetItem[] = useMemo(() => {
    const bucket = userConfig?.plugin_configs?.proton;
    if (!bucket) return [];
    const list = bucket.userPresets ?? bucket.presets ?? [];
    return Array.isArray(list) ? list : [];
  }, [userConfig]);

  const unlinkMutation = useMutation({
    mutationFn: (machineId: string) => unlinkDevice('proton', machineId),
    onSuccess: (res) => {
      if (!res.ok && res.message) alert(res.message);
      void qc.invalidateQueries({ queryKey: ['license-seats', user?.id, 'proton'] });
    },
  });

  const syncRoleMutation = useMutation({
    mutationFn: async () => {
      if (!user || !user.discordId) throw new Error('Missing Discord ID on session');
      await enqueueDiscordRoleSync({
        userId: user.id,
        discordId: user.discordId,
        discordUsername: user.discordHandle,
        pluginId: 'proton',
      });
    },
    onSuccess: () => {
      setSyncMessage(
        isEs
          ? 'Sincronización en cola (`sync_roles`). andromeda-bot actualizará tu rol automáticamente.'
          : 'Role sync queued (`sync_roles`). andromeda-bot will update your role automatically.',
      );
    },
    onError: (err: Error) => setSyncMessage(err.message),
  });

  const bugMutation = useMutation({
    mutationFn: async () => {
      if (!user) return;
      await submitWebBugReport({
        userId: user.id,
        discordId: user.discordId,
        authorName: user.discordHandle || user.displayName,
        reportType: bugType,
        pluginId: 'proton',
        aeVersion: bugAe,
        osPlatform: bugOs,
        title: bugTitle,
        description: bugDesc,
      });
    },
    onSuccess: () => {
      setBugTitle('');
      setBugDesc('');
      setBugSaved(
        isEs
          ? 'Reporte enviado a Supabase y al foro de soporte en Discord.'
          : 'Report saved to Supabase and forwarded to the Discord Bug Forum.',
      );
      void qc.invalidateQueries({ queryKey: ['my-bug-reports', user?.id] });
    },
  });

  const handleDeletePreset = async (presetId: string) => {
    if (!user) return;
    const next = cloudPresets.filter((p) => p.id !== presetId);
    await saveCloudPresets({
      pluginId: 'proton',
      discordId: user.discordId,
      discordUsername: user.discordHandle,
      discordAvatar: user.avatarUrl,
      presets: next,
      existingPluginConfig: userConfig?.plugin_configs?.proton,
    });
    void qc.invalidateQueries({ queryKey: ['user-config', user.id] });
  };

  const handleExportPreset = (preset: CloudPresetItem) => {
    const blob = new Blob(
      [JSON.stringify({ schema: 'andromeda.proton.preset', version: '1.0', ...preset }, null, 2)],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${preset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.proton.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportPreset = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<CloudPresetItem>;
      const newPreset: CloudPresetItem = {
        id: parsed.id || `ptn_${Date.now()}`,
        name: String(parsed.name || file.name.replace(/\.json$/i, '')),
        category: parsed.category || 'Custom',
        createdAt: new Date().toISOString(),
        data: parsed.data ?? (parsed as unknown as CloudPresetItem['data']),
      };
      await saveCloudPresets({
        pluginId: 'proton',
        discordId: user.discordId,
        discordUsername: user.discordHandle,
        discordAvatar: user.avatarUrl,
        presets: [newPreset, ...cloudPresets],
        existingPluginConfig: userConfig?.plugin_configs?.proton,
      });
      void qc.invalidateQueries({ queryKey: ['user-config', user.id] });
    } catch {
      alert('Invalid JSON preset file.');
    }
    e.target.value = '';
  };

  const handleCopyDiag = async () => {
    const summary = [
      `Plugin: Proton`,
      `Tier: ${protonLicense?.tier ?? 'Unlinked'} (${seats.length}/${maxDevices} PCs)`,
      `Discord: @${user?.discordHandle ?? 'unknown'}`,
      `Platform: ${navigator.platform}`,
    ].join(' | ');
    await navigator.clipboard.writeText(summary);
    setCopiedDiag(true);
    window.setTimeout(() => setCopiedDiag(false), 2000);
  };

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center font-mono text-xs text-fog">
        {t('common.loading')}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-5 py-20">
        <div className="deep-glass-card p-8 md:p-10 space-y-6 text-center">
          <h1 className="font-display text-4xl text-white">{t('account.signInTitle')}</h1>
          <p className="text-[14px] text-fog leading-relaxed">{t('account.signInSubtitle')}</p>
          <button
            type="button"
            onClick={() => void signInWithDiscord('/account')}
            className="btn-violet-cta w-full"
          >
            {t('account.continueDiscord')}
          </button>
        </div>
      </div>
    );
  }

  const tabs: { id: AccountTab; label: string; icon: React.ReactNode }[] = [
    { id: 'licenses', label: t('account.tabLicenses'), icon: <KeyRound className="w-4 h-4" /> },
    { id: 'devices', label: t('account.tabDevices'), icon: <Laptop className="w-4 h-4" /> },
    { id: 'presets', label: t('account.tabPresets'), icon: <Cloud className="w-4 h-4" /> },
    { id: 'discord', label: t('account.tabDiscord'), icon: <RefreshCw className="w-4 h-4" /> },
    { id: 'support', label: t('account.tabSupport'), icon: <Bug className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-[1100px] mx-auto px-5 py-10 md:py-14 space-y-8">
        <header className="deep-glass-card p-6 md:p-7 flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.displayName}
                className="w-12 h-12 rounded-full object-cover border border-white/15"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-white/[0.08] flex items-center justify-center font-semibold text-white">
                {user.displayName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <h1 className="font-display text-3xl text-white leading-tight">{user.displayName}</h1>
              <p className="font-mono text-[11.5px] text-fog">@{user.discordHandle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void signOut()}
            className="btn-pill-outline !py-2 !text-[12.5px]"
          >
            <LogOut className="w-3.5 h-3.5" /> {t('account.signOut')}
          </button>
        </header>

        {/* Smooth iOS Segmented Tabs */}
        <div className="flex flex-wrap gap-2" role="tablist">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                whileTap={{ scale: 0.96 }}
                onClick={() => setTab(item.id)}
                className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-medium transition-colors ${
                  active ? 'text-white' : 'text-mist hover:text-white bg-white/[0.03]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="account-ios-tab"
                    transition={IOS_SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full bg-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),inset_0_0_0_1px_rgba(255,255,255,0.12)]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-2">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
              </motion.button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
            transition={{ duration: 0.32, ease: IOS_EASE }}
          >
            {/* Tab 1: Licenses & Downloads */}
            {tab === 'licenses' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-7 deep-glass-card p-7 space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <h2 className="font-display text-3xl text-white">Proton</h2>
                      <span className="glass-badge font-mono text-[11px]">
                        v{release?.latest_version ?? '1.0'}
                      </span>
                    </div>
                    {maskedKey && (
                      <span className="glass-badge font-mono text-[11px]">{maskedKey}</span>
                    )}
                  </div>

                  <p className="text-[14px] text-mist/85">
                    {protonLicense?.key
                      ? `${protonLicense.tier ?? 'Personal'} · ${maxDevices} PCs`
                      : isEs
                        ? 'Activa tu clave dentro de Proton en After Effects o con `/activar` en Discord para verla sincronizada aquí.'
                        : 'Activate your key inside Proton in After Effects or with `/activar` in Discord to sync it here.'}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href={env.VITE_GUMROAD_LIBRARY_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-violet-cta"
                    >
                      {isEs ? 'Abrir en Gumroad Library' : 'Open Gumroad Library'}
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    {!protonLicense?.key && (
                      <a
                        href={env.VITE_GUMROAD_STORE_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-pill-outline !text-[12.5px]"
                      >
                        {isEs ? 'Tienda Gumroad' : 'Gumroad Store'}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </section>

                <section className="lg:col-span-5 deep-glass-card p-7 space-y-4">
                  <h2 className="font-display text-2xl text-white">
                    {isEs ? 'Activar o comprar' : 'Activate or purchase'}
                  </h2>
                  <p className="text-[13.5px] text-fog leading-relaxed">
                    {isEs
                      ? 'Usa `/activar <clave>` en Discord para vincular tu licencia y recibir tu rol automáticamente.'
                      : 'Run `/activar <key>` in Discord to link your license and receive your role automatically.'}
                  </p>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <a
                      href={env.VITE_DISCORD_INVITE_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-pill-ghost !text-[12.5px]"
                    >
                      Discord <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href={env.VITE_GUMROAD_STORE_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-pill-outline !text-[12.5px]"
                    >
                      Store <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </section>
              </div>
            )}

            {/* Tab 2: Devices */}
            {tab === 'devices' && (
              <section className="deep-glass-card p-7 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
                  <h2 className="font-display text-3xl text-white">
                    {isEs ? 'Equipos Activos' : 'Active Workstations'}
                  </h2>
                  <span className="glass-badge font-mono text-[12px]">
                    {seats.length} / {maxDevices} PCs
                  </span>
                </div>

                {loadingSeats ? (
                  <p className="font-mono text-xs text-fog">{t('common.loading')}</p>
                ) : seats.length === 0 ? (
                  <p className="text-[14px] text-fog">
                    {isEs
                      ? 'No hay equipos vinculados aún.'
                      : 'No linked machines found yet.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {seats.map((seat) => (
                      <div
                        key={seat.machine_id}
                        className="p-4 rounded-[14px] bg-white/[0.03] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.07)] flex flex-wrap items-center justify-between gap-4"
                      >
                        <div>
                          <p className="font-semibold text-[15px] text-white">
                            {seat.device_name || seat.machine_id}
                          </p>
                          <p className="font-mono text-[11px] text-fog">
                            {seat.machine_id} · {seat.tier_name || 'Proton'} ·{' '}
                            {new Date(seat.last_seen_at).toLocaleDateString()}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={unlinkMutation.isPending}
                          onClick={() => {
                            if (window.confirm(t('account.unlinkConfirm'))) {
                              unlinkMutation.mutate(seat.machine_id);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ember/20 text-ember hover:bg-ember hover:text-white text-[12px] font-semibold transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> {t('account.unlinkButton')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Tab 3: Cloud Presets */}
            {tab === 'presets' && (
              <section className="deep-glass-card p-7 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
                  <h2 className="font-display text-3xl text-white">Cloud Presets</h2>
                  <label className="btn-pill-ghost cursor-pointer !text-[12px]">
                    <Upload className="w-3.5 h-3.5" /> Import .json
                    <input type="file" accept=".json" onChange={handleImportPreset} className="hidden" />
                  </label>
                </div>

                {cloudPresets.length === 0 ? (
                  <p className="text-[14px] text-fog">
                    {isEs
                      ? 'Sin presets guardados en la nube todavía.'
                      : 'No cloud presets saved yet.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {cloudPresets.map((preset) => (
                      <div
                        key={preset.id}
                        className="p-4 rounded-[14px] bg-white/[0.03] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.07)] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[14px] text-white truncate">
                            {preset.name}
                          </p>
                          <p className="font-mono text-[11px] text-fog">
                            {preset.category || 'Proton'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleExportPreset(preset)}
                            className="p-2 rounded-full bg-white/[0.06] text-frost hover:bg-white/[0.15] transition-colors"
                            aria-label={`Export ${preset.name}`}
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeletePreset(preset.id)}
                            className="p-2 rounded-full bg-white/[0.06] text-ember hover:bg-ember hover:text-white transition-colors"
                            aria-label={`Delete ${preset.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Tab 4: Discord Sync */}
            {tab === 'discord' && (
              <section className="deep-glass-card p-7 space-y-5 max-w-2xl">
                <h2 className="font-display text-3xl text-white">Discord Sync</h2>
                <p className="text-[14px] text-mist/80 leading-relaxed">
                  @{user.discordHandle} · ID{' '}
                  <span className="font-mono text-fog">{user.discordId || 'pending'}</span>
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={syncRoleMutation.isPending}
                    onClick={() => syncRoleMutation.mutate()}
                    className="btn-pill-ghost"
                  >
                    <RefreshCw className="w-4 h-4" /> {t('account.syncRoleButton')}
                  </button>
                  <a
                    href={env.VITE_DISCORD_INVITE_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-pill-outline"
                  >
                    Discord <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                {syncMessage && <p className="font-mono text-[12px] text-blueprint">{syncMessage}</p>}
              </section>
            )}

            {/* Tab 5: Bug Report */}
            {tab === 'support' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-7 deep-glass-card p-7 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display text-3xl text-white">
                      {isEs ? 'Reportar Bug' : 'Submit Report'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => void handleCopyDiag()}
                      className="btn-pill-outline !py-1.5 !text-[12px]"
                    >
                      {copiedDiag ? (
                        <Check className="w-3.5 h-3.5 text-periwinkle" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedDiag ? t('account.diagCopied') : t('account.copyDiag')}
                    </button>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!bugTitle.trim() || !bugDesc.trim()) return;
                      bugMutation.mutate();
                    }}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <select
                        value={bugType}
                        onChange={(e) => setBugType(e.target.value as typeof bugType)}
                        className="glass-input px-3 py-2.5 text-[13px]"
                      >
                        <option value="bug">Bug — Proton</option>
                        <option value="feature">Feature Request</option>
                        <option value="plugin_idea">Idea</option>
                      </select>
                      <input
                        type="text"
                        value={bugAe}
                        onChange={(e) => setBugAe(e.target.value)}
                        placeholder="After Effects"
                        className="glass-input px-3 py-2.5 text-[13px]"
                      />
                      <input
                        type="text"
                        value={bugOs}
                        onChange={(e) => setBugOs(e.target.value)}
                        placeholder="OS"
                        className="glass-input px-3 py-2.5 text-[13px]"
                      />
                    </div>

                    <input
                      type="text"
                      required
                      value={bugTitle}
                      onChange={(e) => setBugTitle(e.target.value)}
                      placeholder={isEs ? 'Título breve' : 'Short title'}
                      className="glass-input w-full px-4 py-2.5 text-[13px]"
                    />
                    <textarea
                      required
                      rows={4}
                      value={bugDesc}
                      onChange={(e) => setBugDesc(e.target.value)}
                      placeholder={isEs ? 'Describe los pasos o detalles…' : 'Describe steps or details…'}
                      className="glass-input w-full px-4 py-2.5 text-[13px]"
                    />
                    <button
                      type="submit"
                      disabled={bugMutation.isPending}
                      className="btn-violet-cta"
                    >
                      {bugMutation.isPending ? 'Sending…' : isEs ? 'Enviar a Discord' : 'Send to Discord'}
                    </button>
                    {bugSaved && <p className="text-[12.5px] text-periwinkle">{bugSaved}</p>}
                  </form>
                </section>

                <section className="lg:col-span-5 deep-glass-card p-7 space-y-4">
                  <h3 className="font-display text-2xl text-white">
                    {isEs ? 'Tus reportes' : 'Recent Reports'}
                  </h3>
                  {bugReports.length === 0 ? (
                    <p className="text-[13.5px] text-fog">
                      {isEs ? 'Sin reportes aún.' : 'No reports yet.'}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {bugReports.map((rep) => (
                        <div
                          key={rep.id}
                          className="p-3.5 rounded-[12px] bg-white/[0.03] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.07)] space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-[13.5px] text-white truncate">
                              {rep.title}
                            </p>
                            <span className="glass-badge font-mono text-[10px] uppercase">
                              {rep.status}
                            </span>
                          </div>
                          <p className="text-[12px] text-fog line-clamp-2">{rep.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
  );
}
