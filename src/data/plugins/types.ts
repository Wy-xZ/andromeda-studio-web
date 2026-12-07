export type LocalizedText = {
  en: string;
  es: string;
};

export type ToolCategory = '3d-camera' | 'workflow' | 'vfx-motion';

export interface ModulePiece {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  specTag: string;
  demoTab: '3d' | 'camera' | 'curves' | 'batch';
  visualKind:
    | 'viewport-views'
    | 'gizmo-xyz'
    | 'mesh-parser'
    | 'dual-rig'
    | 'multi-cam'
    | 'bake-shake'
    | 'auto-dof'
    | 'rack-focus'
    | 'spherical-tour'
    | 'bezier-graph'
    | 'procedural-paths'
    | 'centroid-groups'
    | 'multiplane'
    | 'light-rigs'
    | 'preset-gif'
    | 'cloud-sync'
    | 'bento-utils';
}

export interface RampModule {
  index: number;
  id: string;
  code: string;
  name: LocalizedText;
  shortLabel: LocalizedText;
  tagline: LocalizedText;
  shadowCenter: number;
  shadowWidth: number;
  heightRatio: number;
  aspectRatio: number; // width / height
  demoTab: '3d' | 'camera' | 'curves' | 'batch';
  pieces: ModulePiece[];
}

export interface OperationalContrastItem {
  id: string;
  title: LocalizedText;
  nativeAe: LocalizedText;
  withPlugin: LocalizedText;
  summary: LocalizedText;
  tag: string;
}

export interface LicenseTier {
  id: 'personal' | 'studio';
  name: LocalizedText;
  devices: number;
  priceUsd: number;
  originalPriceUsd?: number;
  recommended?: boolean;
  gumroadUrl: string;
  highlights: LocalizedText[];
}

export interface FaqItem {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
}

export interface PluginDefinition {
  id: string;
  slug: string;
  name: string;
  version: string;
  status: 'active' | 'beta' | 'coming_soon';
  category: ToolCategory;
  aeCompatibility: string;
  runtime: string;
  platforms: string;
  gumroadProductId: string;
  gumroadUrl: string;
  tagline: LocalizedText;
  summary: LocalizedText;
  hasInteractiveDemo: boolean;
  rampModules: RampModule[];
  capabilities: OperationalContrastItem[];
  tiers: LicenseTier[];
  faq: FaqItem[];
}
