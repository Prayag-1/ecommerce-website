import React from 'react';
import { Link } from 'react-router-dom';
import { MdWhatsapp } from 'react-icons/md';
import CountdownTimer from './CountdownTimer';
import brand, { formatMoney } from '../../config/brand';
import noImage from '../../assets/no-image.svg';

const FlashDealCard = ({ deal }) => {
  const whatsapp = String(brand.contact.whatsapp || '').replace(/\D/g, ''); // store.config.json contact.whatsapp

  const handleWhatsAppInquiry = () => {
    const message = `Hi, I'm interested in ${deal.productName}. It's on a deal at ${formatMoney(Math.round(deal.flashPrice))}. Can you tell me more?`;
    window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  };

  const href = deal.productSlug ? `/product/${deal.productSlug}` : null;
  const Wrap = ({ children, className }) => href
    ? <Link to={href} className={className}>{children}</Link>
    : <div className={className}>{children}</div>;

  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-card border border-gray-200 bg-white transition-shadow hover:shadow-card-hover">
      <Wrap className="relative block aspect-square bg-gray-50">
        <img
          src={deal.productImage || noImage}
          alt=""
          loading="lazy"
          onError={(e) => { e.currentTarget.src = noImage; }}
          className="h-full w-full object-contain p-5 transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <span className="badge-deal absolute left-3 top-3">-{Math.round(deal.discountPercentage)}%</span>
        {deal.category && deal.category !== 'All' && (
          <span className="badge absolute right-3 top-3 border border-gray-200 bg-white text-gray-700">{deal.category}</span>
        )}
        {deal.stock > 0 && deal.stock <= 10 && (
          <span className="badge absolute bottom-3 left-3 bg-white text-accent-700 border border-accent-200">Only {deal.stock} left</span>
        )}
      </Wrap>

      <div className="flex flex-1 flex-col p-4">
        <Wrap className="line-clamp-2 text-sm font-semibold text-gray-900 hover:text-primary-600">{deal.productName}</Wrap>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
          <span className="text-lg font-bold text-accent-700">{formatMoney(Math.round(deal.flashPrice))}</span>
          <span className="text-sm text-gray-500 line-through">{formatMoney(Math.round(deal.originalPrice))}</span>
        </p>

        <div className="mt-4 border-t border-gray-200 pt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Ends in</p>
          <CountdownTimer endDate={deal.endDate} className="justify-start gap-1" />
        </div>

        <div className="mt-auto flex gap-2 pt-4">
          {href && <Link to={href} className="btn-primary h-10 flex-1">View product</Link>}
          {whatsapp && (
            <button
              type="button"
              onClick={handleWhatsAppInquiry}
              className={`btn-outline h-10 ${href ? 'w-10 px-0' : 'flex-1'}`}
              aria-label="Ask about this deal on WhatsApp"
              title="Ask on WhatsApp"
            >
              <MdWhatsapp className="h-5 w-5 text-secondary-600" />
              {!href && 'Ask on WhatsApp'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default FlashDealCard;
