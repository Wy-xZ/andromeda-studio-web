import { Suspense, lazy } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { PageShell } from '@/components/layout/PageShell';
import { HomePage } from '@/features/home/HomePage';
import { ToolsCatalogPage } from '@/features/tools/catalog/ToolsCatalogPage';
import { ProductPage } from '@/features/tools/product-page/ProductPage';
import { DocsPage } from '@/features/docs/DocsPage';
import { CommunityPage } from '@/features/community/CommunityPage';
import { AccountPage } from '@/features/account/AccountPage';
import { LegalPage } from '@/features/legal/LegalPage';
import { NotFoundPage } from '@/features/legal/NotFoundPage';

const AuthCallbackPage = lazy(() =>
  import('@/features/account/AuthCallbackPage').then((m) => ({ default: m.AuthCallbackPage })),
);

export const router = createBrowserRouter([
  {
    element: <PageShell />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/tools', element: <ToolsCatalogPage /> },
      { path: '/tools/:slug', element: <ProductPage /> },
      { path: '/docs', element: <DocsPage /> },
      { path: '/docs/:section', element: <DocsPage /> },
      { path: '/community', element: <CommunityPage /> },
      { path: '/account', element: <AccountPage /> },
      { path: '/legal/:doc', element: <LegalPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/auth/callback',
    element: (
      <Suspense fallback={null}>
        <AuthCallbackPage />
      </Suspense>
    ),
  },
]);
