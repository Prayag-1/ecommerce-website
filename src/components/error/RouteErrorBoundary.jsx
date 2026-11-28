import React from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';

// Shown instead of a page that failed to render (for example when a request
// for its data failed). The rest of the layout stays usable.
const PageErrorFallback = ({ error, resetErrorBoundary }) => {
  const status = error?.response?.status;
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const message = offline
    ? 'You appear to be offline. Check your connection and try again.'
    : status >= 500 || !status
      ? 'We could not load this page right now. Please try again in a moment.'
      : 'This page could not be loaded.';

  return (
    <div className="flex items-center justify-center min-h-[40vh] px-4 py-12" role="alert">
      <div className="max-w-md w-full text-center">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Something went wrong</h2>
        <p className="text-gray-600 mb-6">{message}</p>
        {import.meta.env.DEV && error?.message && (
          <p className="text-xs text-gray-400 mb-6 break-words">Details (development only): {error.message}</p>
        )}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={resetErrorBoundary}
            className="bg-primary-500 hover:bg-primary-600 text-white font-medium py-2 px-5 rounded-md transition duration-300"
          >
            Try again
          </button>
          <a
            href="/"
            className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-2 px-5 rounded-md transition duration-300"
          >
            Go to home page
          </a>
        </div>
      </div>
    </div>
  );
};

// Catches render errors in the current page so one failed request or bug
// shows a message instead of a blank screen. Navigating to another page, or
// "Try again" (which also retries failed data requests), clears it.
const RouteErrorBoundary = ({ children }) => {
  const location = useLocation();
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          FallbackComponent={PageErrorFallback}
          onReset={reset}
          resetKeys={[location.pathname]}
          onError={(error) => console.error('Page failed to render:', error)}
        >
          {children}
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};

export default RouteErrorBoundary;
