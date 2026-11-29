import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Clock } from 'lucide-react';
import api from '../../services/api';
import SectionHeader from '../ui/SectionHeader';
import { formatMoney } from '../../config/brand';
import noImage from '../../assets/no-image.svg';

const timeLeft = (end) => {
  const ms = new Date(end).getTime() - Date.now();
  if (ms <= 0) return 'Ending now';
  const h = Math.floor(ms / 36e5);
  if (h >= 48) return `${Math.floor(h / 24)} days left`;
  if (h >= 1) return `${h} h left`;
  return `${Math.max(1, Math.floor(ms / 6e4))} min left`;
};

// Live flash deals from Admin > Flash Deals. Hidden when there are none.
const DealsSection = () => {
  const { data: deals = [] } = useQuery({
    queryKey: ['flash-deals', 'home'],
    queryFn: async () => (await api.get('/flash-deals', { params: { limit: 4 } })).data?.data || [],
    staleTime: 60 * 1000
  });
  if (!deals.length) return null;

  return (
    <section className="py-10 md:py-14">
      <div className="page-wrap">
        <div className="rounded-panel border border-accent-100 bg-accent-50 p-5 md:p-8">
          <SectionHeader
            title="Deals ending soon"
            subtitle="Limited-time prices while stock lasts"
            actionTo="/flash-deals"
            action="All deals"
          />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {deals.map(deal => {
              const card = (
                <>
                  <div className="relative aspect-square bg-gray-50">
                    <img src={deal.productImage || noImage} alt="" loading="lazy" className="h-full w-full object-contain p-4" onError={(e) => { e.currentTarget.src = noImage; }} />
                    <span className="badge-deal absolute left-3 top-3">-{Math.round(deal.discountPercentage)}%</span>
                  </div>
                  <div className="p-3 sm:p-4">
                    <p className="line-clamp-2 text-sm font-medium text-gray-900">{deal.productName}</p>
                    <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
                      <span className="text-base font-bold text-accent-700">{formatMoney(deal.flashPrice)}</span>
                      <span className="text-xs text-gray-500 line-through">{formatMoney(deal.originalPrice)}</span>
                    </p>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-gray-600">
                      <Clock className="h-3.5 w-3.5" /> {timeLeft(deal.endDate)}
                    </p>
                  </div>
                </>
              );
              const cls = 'overflow-hidden rounded-card border border-gray-200 bg-white transition-shadow hover:shadow-card-hover';
              return deal.productSlug
                ? <Link key={deal._id} to={`/product/${deal.productSlug}`} className={cls}>{card}</Link>
                : <div key={deal._id} className={cls}>{card}</div>;
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default DealsSection;
