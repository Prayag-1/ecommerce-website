import React from 'react';
import { Link } from 'react-router-dom';

// Page header used by listing pages: breadcrumb, title, one line of context
// and optional actions on the right. tone="tint" gives the ice-blue band.
const PageHeader = ({ title, subtitle, crumbs = [], children, tone = 'plain' }) => (
  <div className={tone === 'tint' ? 'border-b border-primary-100 bg-primary-50' : 'border-b border-gray-200 bg-white'}>
    <div className="page-wrap py-8 md:py-10">
      <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
        <Link to="/" className="hover:text-primary-600">Home</Link>
        {crumbs.map(([to, label]) => (
          <React.Fragment key={label}>
            <span className="mx-2 text-gray-300">/</span>
            {to ? <Link to={to} className="hover:text-primary-600">{label}</Link> : <span className="text-gray-700">{label}</span>}
          </React.Fragment>
        ))}
      </nav>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="mt-2 text-gray-600">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  </div>
);

export default PageHeader;
