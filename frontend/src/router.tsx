import { createBrowserRouter } from 'react-router'

import { Layout } from './components/Layout'
import { LazyScanPage } from './pages/LazyScanPage'
import { MetricsPage } from './pages/MetricsPage'
import { ReviewPage } from './pages/ReviewPage'
import { UploadPage } from './pages/UploadPage'

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <UploadPage /> },
      { path: '/batches/:batchId/scan', element: <LazyScanPage /> },
      { path: '/batches/:batchId/review', element: <ReviewPage /> },
      { path: '/metrics/:profile', element: <MetricsPage /> },
    ],
  },
])
