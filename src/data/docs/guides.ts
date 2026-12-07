import type { LocalizedText } from '../plugins/types';

export interface DocSection {
  slug: string;
  title: LocalizedText;
  summary: LocalizedText;
  steps: {
    heading: LocalizedText;
    body: LocalizedText;
    code?: string;
  }[];
}

export const docSections: DocSection[] = [
  {
    slug: 'installation',
    title: { en: 'Installation (.zxp)', es: 'Instalación (.zxp)' },
    summary: {
      en: 'Windows & macOS setup in 3 steps.',
      es: 'Instalación en Windows y macOS en 3 pasos.',
    },
    steps: [
      {
        heading: { en: '1. Download .zxp', es: '1. Descarga el .zxp' },
        body: {
          en: 'Get `Proton_v1.0.zxp` from Gumroad Library or `/account`.',
          es: 'Descarga `Proton_v1.0.zxp` desde Gumroad Library o `/account`.',
        },
      },
      {
        heading: { en: '2. Install via ZXP Manager', es: '2. Instala con gestor ZXP' },
        body: {
          en: 'Close After Effects and drop `Proton_v1.0.zxp` into ZXPInstaller or Anastasiy’s.',
          es: 'Cierra After Effects y arrastra `Proton_v1.0.zxp` a ZXPInstaller o Anastasiy’s.',
        },
      },
      {
        heading: { en: '3. Open in After Effects', es: '3. Abre en After Effects' },
        body: {
          en: 'Go to `Window → Extensions → Proton` and dock the panel.',
          es: 'Ve a `Ventana → Extensiones → Proton` y acopla el panel.',
        },
      },
    ],
  },
  {
    slug: 'activation',
    title: { en: 'License & Seats', es: 'Licencia y Asientos' },
    summary: {
      en: 'Personal (2 PCs) & Studio (5 PCs) management.',
      es: 'Gestión de asientos Personal (2 PCs) y Studio (5 PCs).',
    },
    steps: [
      {
        heading: { en: 'Activate in Proton', es: 'Activa en Proton' },
        body: {
          en: 'Paste your Gumroad key on startup to register your Machine ID (`PTN-...`).',
          es: 'Pega tu clave de Gumroad al iniciar para registrar tu Machine ID (`PTN-...`).',
        },
      },
      {
        heading: { en: 'Unlink remotely', es: 'Desvincula remotamente' },
        body: {
          en: 'Release old seats anytime from `/account` or `/dispositivos` in Discord.',
          es: 'Libera equipos anteriores desde `/account` o `/dispositivos` en Discord.',
        },
      },
    ],
  },
  {
    slug: 'cloud-sync',
    title: { en: 'Cloud Sync & Presets', es: 'Cloud Sync y Presets' },
    summary: {
      en: 'Sync `.proton.json` presets across PCs & Discord.',
      es: 'Sincroniza presets `.proton.json` entre PCs y Discord.',
    },
    steps: [
      {
        heading: { en: 'Connect Discord', es: 'Conecta Discord' },
        body: {
          en: 'Click "Sign in with Discord" in Proton Settings to sync your account.',
          es: 'Haz clic en "Conectar con Discord" en Ajustes de Proton.',
        },
      },
      {
        heading: { en: 'Portable storage', es: 'Almacenamiento aislado' },
        body: {
          en: 'Presets save under `plugin_configs.proton` and export from `/mis-presets`.',
          es: 'Tus presets se guardan en `plugin_configs.proton` y se exportan con `/mis-presets`.',
        },
      },
    ],
  },
  {
    slug: 'troubleshooting',
    title: { en: 'Troubleshooting', es: 'Solución de Problemas' },
    summary: {
      en: 'Network permissions and blank panel fixes.',
      es: 'Permisos de red y paneles en blanco.',
    },
    steps: [
      {
        heading: { en: 'Allow Scripts Network Access', es: 'Permitir acceso a red' },
        body: {
          en: 'Enable "Allow Scripts to Write Files and Access Network" in AE Preferences.',
          es: 'Activa "Permitir que los scripts escriban archivos y accedan a la red" en Preferencias de AE.',
        },
      },
      {
        heading: { en: 'Unsigned dev builds', es: 'Builds de prueba' },
        body: {
          en: 'Official `.zxp` builds are signed. Dev builds require `PlayerDebugMode = 1`.',
          es: 'Las versiones oficiales están firmadas. Para pruebas locales activa `PlayerDebugMode = 1`.',
        },
        code: 'macOS: defaults write com.adobe.CSXS.11 PlayerDebugMode 1',
      },
    ],
  },
];
