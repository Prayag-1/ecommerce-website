import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Heart, Loader2, ShoppingBag, Star } from 'lucide-react';
import { useWishlist } from '../../contexts/WishlistContext';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';
import { formatMoney } from '../../config/brand';
import noImage from '../../assets/no-image.svg';

// Price shown on the card: flash/effective price, then special offer, then
// a configured discount, then the regular price
const priceOf = (p) => {
  if (p.effectivePrice !== undefined) return p.effectivePrice;
  const regular = p.regularPrice || p.price || 0;
  if (p.specialOfferPrice && p.specialOfferPrice < regular) return p.specialOfferPrice;
  if (p.discountValue > 0 && p.regularPrice) {
    return p.discountType === 'percentage'
      ? p.regularPrice * (1 - p.discountValue / 100)
      : p.regularPrice - p.discountValue;
  }
  return regular;
};

// "Add to cart" button: on hover (mouse only) the label slides to "Let's go";
// after a successful add it shows "Added!" with a check for a moment.
export const AddToCartButton = ({ onAdd, inCart, className, size = 'md', variant = 'solid' }) => {
  const [state, setState] = useState('idle'); // idle | busy | done
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const click = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (state !== 'idle') return;
    setState('busy');
    const ok = await onAdd();
    if (ok === false) {
      setState('idle');
      return;
    }
    setState('done');
    timer.current = setTimeout(() => setState('idle'), 1200);
  };

  const label = inCart ? 'Add one more' : 'Add to cart';
  const height = size === 'sm' ? 'h-9 text-[13px]' : 'h-10 text-sm';

  return (
    <button
      type="button"
      onClick={click}
      aria-live="polite"
      className={cn(
        'group/btn relative w-full overflow-hidden rounded-lg font-semibold transition-colors duration-200',
        height,
        state === 'done'
          ? 'bg-secondary-600 text-white border border-secondary-600'
          : variant === 'outline'
            ? 'border border-primary-500 bg-white text-primary-600 hover:bg-primary-500 hover:text-white active:bg-primary-600'
            : 'border border-primary-500 bg-primary-500 text-white hover:bg-primary-600 hover:border-primary-600 active:bg-primary-700',
        className
      )}
    >
      {state === 'busy' && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Loader2 className="h-4 w-4 animate-spin" aria-label="Adding" />
        </span>
      )}
      {state === 'done' && (
        <span className="absolute inset-0 flex items-center justify-center gap-1.5 animate-[pop_220ms_ease-out]">
          <Check className="h-4 w-4" strokeWidth={3} /> Added!
        </span>
      )}
      {state === 'idle' && (
        <>
          <span className="absolute inset-0 flex items-center justify-center gap-1.5 transition-transform duration-200 [@media(hover:hover)]:group-hover/btn:-translate-y-full">
            <ShoppingBag className="h-4 w-4" /> {label}
          </span>
          <span aria-hidden="true" className="absolute inset-0 hidden items-center justify-center gap-1.5 translate-y-full transition-transform duration-200 [@media(hover:hover)]:flex [@media(hover:hover)]:group-hover/btn:translate-y-0">
            Let&apos;s go <ArrowRight className="h-4 w-4 -translate-x-1 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
          </span>
        </>
      )}
    </button>
  );
};

// The null check lives in this wrapper so the hooks below always run in the
// same order
const ProductCard = (props) => {
  if (!props.product || !props.product._id) return null;
  return <ProductCardContent {...props} />;
};

const ProductCardContent = ({ product, className }) => {
  const [loaded, setLoaded] = useState(false);
  const [wishBusy, setWishBusy] = useState(false);
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const { addToCart, isInCart } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const id = product._id || product.id;
  const href = `/product/${product.slug}`;
  const price = priceOf(product);
  const regular = product.regularPrice || product.price || 0;
  const discount = regular > price ? Math.round(((regular - price) / regular) * 100) : 0;
  const image = product.images?.[0] || product.image || noImage;
  const wished = isInWishlist(id);
  const reviews = product.reviewCount || 0;

  const toggleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (wishBusy) return;
    setWishBusy(true);
    try {
      if (wished) await removeFromWishlist(id);
      else await addToWishlist(product);
    } finally {
      setWishBusy(false);
    }
  };

  const add = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: location.pathname } } });
      return false;
    }
    return addToCart(id, 1);
  };

  return (
    <div className={cn('group relative flex h-full flex-col overflow-hidden rounded-card border border-gray-200 bg-white transition-shadow hover:shadow-card-hover', className)}>
      <Link to={href} className="relative block aspect-square bg-gray-50" aria-label={product.name}>
        {!loaded && <div className="absolute inset-0 bg-gray-100" />}
        <img
          src={image}
          alt=""
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = noImage; setLoaded(true); }}
          className={cn('h-full w-full object-contain p-4 transition-transform duration-300 group-hover:scale-[1.03]', loaded ? 'opacity-100' : 'opacity-0')}
        />
        {discount > 0 && (
          <span className="badge-deal absolute left-3 top-3">-{discount}%</span>
        )}
      </Link>

      <button
        type="button"
        onClick={toggleWishlist}
        aria-pressed={wished}
        aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
        className={cn(
          'absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full border bg-white transition-colors',
          wished ? 'border-primary-200 text-primary-500' : 'border-gray-200 text-gray-500 hover:text-primary-600 hover:border-primary-500'
        )}
      >
        <Heart className={cn('h-4 w-4', wished && 'fill-current')} />
      </button>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        {product.brand?.name && (
          <p className="mb-1 truncate text-xs font-medium text-gray-500">{product.brand.name}</p>
        )}
        <Link to={href} className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-snug text-gray-900 hover:text-primary-600">
          {product.name}
        </Link>
        {reviews > 0 && (
          <div className="mt-1.5 flex items-center gap-1 text-xs text-gray-600">
            <Star className="h-3.5 w-3.5 fill-accent-500 text-accent-500" />
            <span className="font-medium text-gray-900">{Number(product.rating || 0).toFixed(1)}</span>
            <span>({reviews})</span>
          </div>
        )}
        <div className="mt-auto pt-3">
          <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
            <span className="text-base font-semibold text-gray-900">{formatMoney(price)}</span>
            {discount > 0 && <span className="text-xs text-gray-500 line-through">{formatMoney(regular)}</span>}
          </div>
          <AddToCartButton onAdd={add} inCart={isInCart(id)} size="sm" variant="outline" />
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
