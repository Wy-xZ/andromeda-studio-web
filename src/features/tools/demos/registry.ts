import React from 'react';
import type { ProtonDemoTab } from './proton/ProtonMiniDemo';

export type DemoComponent = React.LazyExoticComponent<
  React.ComponentType<{ initialTab?: ProtonDemoTab; onInteract?: () => void }>
>;

export const demoRegistry: Record<string, DemoComponent> = {
  proton: React.lazy(() => import('./proton/ProtonMiniDemo')),
};
