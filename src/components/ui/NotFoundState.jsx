import React from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';

// Friendly "couldn't find it" screen with the most useful next steps
const NotFoundState = ({
  code,
  title = "We couldn't find that page",
  text = 'It may have moved or no longer exists. Try searching, or carry on shopping.',
  primary = { to: '/products', label: 'Shop all products' },
  secondary = { to: '/', label: 'Go to homepage' }
}) => (
  <div className="page-wrap flex min-h-[60vh] items-center justify-center py-16">
    <div className="max-w-lg text-center">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary-50 text-primary-500">
        <Search className="h-6 w-6" />
      </span>
      {code && <p className="mt-6 text-sm font-semibold text-primary-500">{code}</p>}
      <h1 className="mt-2 font-heading text-3xl font-bold text-gray-900 md:text-4xl">{title}</h1>
      <p className="mt-3 text-gray-600">{text}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {primary && <Link to={primary.to} className="btn-primary">{primary.label}</Link>}
        {secondary && <Link to={secondary.to} className="btn-outline">{secondary.label}</Link>}
      </div>
    </div>
  </div>
);

export default NotFoundState;
