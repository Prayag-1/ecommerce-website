import React from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';

const ServerErrorPage = () => (
  <div className="page-wrap flex min-h-[60vh] items-center justify-center py-16">
    <div className="max-w-lg text-center">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-accent-50 text-accent-600">
        <RefreshCw className="h-6 w-6" />
      </span>
      <p className="mt-6 text-sm font-semibold text-accent-700">Something went wrong</p>
      <h1 className="mt-2 font-heading text-3xl font-bold text-gray-900 md:text-4xl">We couldn't load this page</h1>
      <p className="mt-3 text-gray-600">This is usually temporary. Please try again in a moment.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => window.location.reload()} className="btn-primary">Try again</button>
        <Link to="/" className="btn-outline">Go to homepage</Link>
      </div>
    </div>
  </div>
);

export default ServerErrorPage;
