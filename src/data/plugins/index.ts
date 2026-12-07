import { protonPlugin } from './proton';
import type { PluginDefinition } from './types';

export const pluginsRegistry: PluginDefinition[] = [protonPlugin];

export function getPluginBySlug(slug: string): PluginDefinition | undefined {
  return pluginsRegistry.find((p) => p.slug.toLowerCase() === slug.toLowerCase());
}
