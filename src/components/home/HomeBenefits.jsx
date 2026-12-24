import React from 'react';
import { BadgeCheck, PackageCheck, QrCode, Truck, Wallet } from 'lucide-react';
import { formatMoney, flatShipping, payNow } from '../../config/brand';

// Only promises the software actually keeps: pay on delivery, the configured
// flat delivery fee, order tracking, admin-approved seller products, and QR
// payment when the store has switched it on.
const HomeBenefits = () => {
  const items = [
    [Wallet, 'Pay on delivery', 'Pay in cash when your order arrives'],
    [Truck, flatShipping > 0 ? `${formatMoney(flatShipping)} flat delivery` : 'Simple delivery', 'One delivery fee, shown before you pay'],
    [PackageCheck, 'Track every order', 'Follow each order from your account'],
    payNow.enabled
      ? [QrCode, `Pay by ${payNow.provider} QR`, 'Scan, pay and upload your receipt']
      : [BadgeCheck, 'Checked sellers', 'Every seller product is reviewed first']
  ];
  return (
    <section aria-label="Why shop with us" className="border-b border-gray-200 bg-white">
      <ul className="page-wrap grid grid-cols-2 lg:grid-cols-4">
        {items.map(([Icon, title, text], i) => (
          <li
            key={title}
            className={`flex items-start gap-3 py-5 sm:items-center lg:px-6 ${i % 2 === 1 ? 'pl-4 sm:pl-6' : 'pr-4'} ${i > 0 ? 'lg:border-l lg:border-gray-200' : 'lg:pl-0'} ${i < 2 ? 'border-b border-gray-200 lg:border-b-0' : ''}`}
          >
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-secondary-600 sm:mt-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900">{title}</p>
              <p className="hidden text-xs text-gray-500 sm:block">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default HomeBenefits;
