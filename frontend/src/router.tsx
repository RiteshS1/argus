import { createBrowserRouter, Navigate } from 'react-router'

import { LegacyRedirect } from './pages/LegacyRedirect'

/**
 * "/" is the story; "/app/…" is the studio. Each studio route names the
 * field notes its sidebar should show (`handle.notes`, read in StudioShell).
 * `handle.offline: true` marks pages readable without the backend (the guide,
 * the flowchart), so visitors have something to read while it wakes.
 *
 * Every page is code-split with React Router's `lazy`: a visitor reading the
 * landing page never downloads the studio's charts and review queue, and vice
 * versa. The router fetches a page's chunk before rendering it.
 */
export const router = createBrowserRouter([
  { path: '/', lazy: async () => ({ Component: (await import('./pages/landing/LandingPage')).LandingPage }) },
  {
    path: '/app',
    lazy: async () => ({ Component: (await import('./components/studio/StudioShell')).StudioShell }),
    children: [
      {
        index: true,
        handle: { notes: 'upload' },
        lazy: async () => ({ Component: (await import('./pages/UploadPage')).UploadPage }),
      },
      {
        path: 'batches/:batchId/scan',
        handle: { notes: 'scan' },
        lazy: async () => ({ Component: (await import('./pages/ScanPage')).ScanPage }),
      },
      {
        path: 'batches/:batchId/review',
        handle: { notes: 'review' },
        lazy: async () => ({ Component: (await import('./pages/ReviewPage')).ReviewPage }),
      },
      {
        path: 'pipeline',
        handle: { notes: 'pipeline', offline: true },
        lazy: async () => ({ Component: (await import('./pages/PipelinePage')).PipelinePage }),
      },
      {
        path: 'guide',
        handle: { notes: 'guide', offline: true },
        lazy: async () => ({ Component: (await import('./pages/GuidePage')).GuidePage }),
      },
      {
        path: 'metrics/:profile',
        handle: { notes: 'metrics' },
        lazy: async () => ({ Component: (await import('./pages/MetricsPage')).MetricsPage }),
      },
    ],
  },
  { path: '/batches/:batchId/scan', element: <LegacyRedirect to={(p) => `/app/batches/${p.batchId}/scan`} /> },
  { path: '/batches/:batchId/review', element: <LegacyRedirect to={(p) => `/app/batches/${p.batchId}/review`} /> },
  { path: '/metrics/:profile', element: <LegacyRedirect to={(p) => `/app/metrics/${p.profile}`} /> },
  { path: '*', element: <Navigate to="/" replace /> },
])
