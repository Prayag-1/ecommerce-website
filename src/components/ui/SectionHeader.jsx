import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

// One section heading style for every list on the site: title on the left,
// the action ("View all") on the right.
const SectionHeader = ({ title, subtitle, action, actionTo, className = '' }) => (
  <div className={`mb-5 flex items-end justify-between gap-4 ${className}`}>
    <div className="min-w-0">
      <h2 className="section-title">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
    </div>
    {actionTo && (
      <Link
        to={actionTo}
        className="group inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-gray-900 hover:text-primary-600"
      >
        {action || 'View all'}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    )}
  </div>
);

export default SectionHeader;
