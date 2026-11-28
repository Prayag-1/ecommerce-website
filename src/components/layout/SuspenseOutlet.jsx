import React, { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import RouteErrorBoundary from '../error/RouteErrorBoundary';

export const PageLoader = () => (
  <div className="flex items-center justify-center min-h-[40vh]" role="status" aria-label="Loading page">
    <div className="h-10 w-10 rounded-full border-4 border-gray-200 border-t-primary-500 animate-spin" />
  </div>
);

// Pages are lazy-loaded (see App.jsx). Wrapping the Outlet keeps the
// surrounding layout (header, sidebar) visible while a page chunk downloads,
// and shows an error message in place of a page that fails to render.
const SuspenseOutlet = () => (
  <RouteErrorBoundary>
    <Suspense fallback={<PageLoader />}>
      <Outlet />
    </Suspense>
  </RouteErrorBoundary>
);

export default SuspenseOutlet;
