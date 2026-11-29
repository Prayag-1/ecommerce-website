import React from 'react';
import { NavLink } from 'react-router-dom';
import SuspenseOutlet from './SuspenseOutlet';
import { useAuth } from '../../contexts/AuthContext';

// Customer account: a plain page with tabs across the top (no sidebar)
const TABS = [
  { to: '/account', label: 'Overview', end: true },
  { to: '/account/orders', label: 'Orders' },
  { to: '/account/wishlist', label: 'Wishlist' },
  { to: '/account/profile', label: 'Profile' },
  { to: '/account/settings', label: 'Settings' }
];

const DashboardLayout = () => {
  const { currentUser } = useAuth();

  return (
    <div className="page-wrap py-8 md:py-10">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="page-title">Your account</h1>
          {currentUser && (
            <p className="mt-1 text-sm text-gray-500">{currentUser.name} · {currentUser.email}</p>
          )}
        </div>
      </div>

      <nav aria-label="Account" className="-mx-4 mt-6 overflow-x-auto border-b border-gray-200 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ul className="flex gap-6">
          {TABS.map(tab => (
            <li key={tab.to}>
              <NavLink
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `relative inline-flex h-11 items-center whitespace-nowrap text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-gray-900 after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-gray-900'
                      : 'text-gray-500 hover:text-gray-900'
                  }`
                }
              >
                {tab.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-8">
        <SuspenseOutlet />
      </div>
    </div>
  );
};

export default DashboardLayout;
