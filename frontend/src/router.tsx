import { createBrowserRouter, Navigate } from 'react-router'

import { StudioShell } from './components/studio/StudioShell'
import { LandingPage } from './pages/landing/LandingPage'
import { LegacyRedirect } from './pages/LegacyRedirect'
import { MetricsPage } from './pages/MetricsPage'
import { PipelinePage } from './pages/PipelinePage'
import { ReviewPage } from './pages/ReviewPage'
import { ScanPage } from './pages/ScanPage'
import { UploadPage } from './pages/UploadPage'

/**
 * "/" is the story; "/app/…" is the studio. Each studio route names the
 * field notes its sidebar should show (`handle.notes`, read in StudioShell).
 */
export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  {
    path: '/app',
    element: <StudioShell />,
    children: [
      { index: true, element: <UploadPage />, handle: { notes: 'upload' } },
      { path: 'batches/:batchId/scan', element: <ScanPage />, handle: { notes: 'scan' } },
      { path: 'batches/:batchId/review', element: <ReviewPage />, handle: { notes: 'review' } },
      { path: 'pipeline', element: <PipelinePage />, handle: { notes: 'pipeline' } },
      { path: 'metrics/:profile', element: <MetricsPage />, handle: { notes: 'metrics' } },
    ],
  },
  { path: '/batches/:batchId/scan', element: <LegacyRedirect to={(p) => `/app/batches/${p.batchId}/scan`} /> },
  { path: '/batches/:batchId/review', element: <LegacyRedirect to={(p) => `/app/batches/${p.batchId}/review`} /> },
  { path: '/metrics/:profile', element: <LegacyRedirect to={(p) => `/app/metrics/${p.profile}`} /> },
  { path: '*', element: <Navigate to="/" replace /> },
])
