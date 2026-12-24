import React, { useEffect } from 'react';
import { ShoppingBag } from 'lucide-react';
import EmptyState from '../components/ui/EmptyState';
import { Link } from 'react-router-dom';
import { useCart } from '../contexts/CartContext';
import { currencySymbol, formatMoney, flatShipping } from '../config/brand';

const CartPage = () => {
  // Scroll to top when component mounts
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const cartContext = useCart();
  const { 
    items, 
    itemCount, 
    totalValue, 
    updateCartItem, 
    removeFromCart,
    clearCart,
    formatPrice,
    loading,
    hasDeletedProducts,
    cleanupDeletedProducts
  } = cartContext || {};
  
  // Helper function to calculate the effective price of a product
  const getEffectivePrice = (product) => {
    if (!product) return 0;
    
    // First check for special offer price
    if (product.specialOfferPrice && product.specialOfferPrice < product.regularPrice) {
      return product.specialOfferPrice;
    }
    
    // Then check for discount value
    if (product.discountValue > 0) {
      if (product.discountType === 'percentage') {
        return product.regularPrice * (1 - product.discountValue / 100);
      } else {
        return product.regularPrice - product.discountValue;
      }
    }
    
    // Default to regular price
    return product.regularPrice || 0;
  };
  
  // Helper function to calculate savings for a product
  const getSavings = (product) => {
    if (!product) return 0;
    
    // Special offer price savings
    if (product.specialOfferPrice && product.specialOfferPrice < product.regularPrice) {
      return product.regularPrice - product.specialOfferPrice;
    }
    
    // Discount savings
    if (product.discountValue > 0) {
      if (product.discountType === 'percentage') {
        return (product.regularPrice * product.discountValue) / 100;
      } else {
        return product.discountValue;
      }
    }
    
    return 0;
  };

  const handleQuantityChange = async (itemId, quantity) => {
    if (quantity < 1) return;
    await updateCartItem(itemId, quantity);
  };

  const handleRemoveItem = async (itemId) => {
    await removeFromCart(itemId);
  };

  const handleClearCart = async () => {
    await clearCart();
  };

  if (loading) {
    return (
      <div className="page-wrap py-6 sm:py-8 md:py-10">
        <h1 className="page-title mb-6">Your cart</h1>
        <div className="flex justify-center items-center h-60">
          <div className="animate-spin inline-block w-8 h-8 border-4 rounded-full text-primary-500 border-t-transparent" role="status">
            <span className="sr-only">Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="page-wrap py-8 md:py-12">
        <h1 className="page-title mb-6">Your cart</h1>
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          text="Find something you like and it will wait here until you're ready."
          actionTo="/products"
          actionLabel="Start shopping"
          secondaryTo="/categories"
          secondaryLabel="Browse categories"
        />
      </div>
    );
  }

  return (
    <div className="page-wrap py-6 sm:py-8 md:py-10">
      <h1 className="page-title mb-6">Your cart</h1>
      
      {/* Deleted Products Notification */}
      {hasDeletedProducts && typeof hasDeletedProducts === 'function' && hasDeletedProducts() && (
        <div className="mb-4 md:mb-6 bg-amber-50 border border-amber-200 rounded-mobile-lg p-4">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-amber-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3 flex-1">
              <h3 className="text-sm font-medium text-amber-800">
                Some items in your cart are no longer available
              </h3>
              <p className="mt-1 text-sm text-amber-700">
                These products may have been removed or are out of stock. Click the button below to remove them from your cart.
              </p>
              <div className="mt-3">
                <button
                  onClick={() => {
                    if (cleanupDeletedProducts && typeof cleanupDeletedProducts === 'function') {
                      cleanupDeletedProducts();
                    }
                  }}
                  className="bg-amber-100 hover:bg-amber-200 text-amber-800 text-sm font-medium px-3 py-1.5 rounded-md transition-colors"
                >
                  Remove Unavailable Items
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      <div className="grid grid-cols-1 gap-4 md:gap-6 md:grid-cols-3">
        <div className="md:col-span-2">
          {/* Cart items */}
          <div className="bg-white rounded-mobile-lg border border-gray-200 overflow-hidden">
            <div className="p-3.5 md:p-4 border-b border-admin-slate-200">
              <div className="flex justify-between items-center">
                <h2 className="text-base md:text-lg font-medium text-admin-slate-800">{itemCount} {itemCount === 1 ? "item" : "items"}</h2>
                <button 
                  onClick={handleClearCart}
                  className="text-secondary-500 hover:text-secondary-600 active:text-secondary-700 text-xs md:text-sm font-medium"
                >
                  Clear Cart
                </button>
              </div>
            </div>
            
            <ul>
              {items.map(item => (
                <li key={item._id} className="border-b border-admin-slate-200 last:border-b-0 p-3.5 md:p-4">
                  <div className="flex items-center gap-3 md:gap-4">
                    {/* Product image */}
                    <div className="w-16 h-16 md:w-20 md:h-20 flex-shrink-0">
                      <img 
                        src={item.product.images && item.product.images[0] ? item.product.images[0] : '/images/placeholder.jpg'} 
                        alt={item.product.name}
                        className="w-full h-full object-cover rounded-mobile"
                      />
                    </div>
                    
                    {/* Product info */}
                    <div className="flex-grow">
                      <Link to={`/product/${item.product.slug}`} className="text-sm md:text-base font-medium line-clamp-2 text-admin-slate-800 hover:text-primary-600">
                        {item.product.name}
                      </Link>
                      
                      {/* Product attributes if any */}
                      {item.attributes && Object.keys(item.attributes).length > 0 && (
                        <div className="text-xs md:text-sm text-admin-slate-500 mt-1.5">
                          {Object.entries(item.attributes).map(([key, value]) => (
                            <span key={key} className="mr-2">{key}: {value}</span>
                          ))}
                        </div>
                      )}
                      
                      {/* Price */}
                      <div className="mt-1.5">
                        {/* Current price - using our helper function */}
                        <span className="text-sm md:text-base font-medium text-primary-600">
                          {currencySymbol} {formatPrice(getEffectivePrice(item.product))}
                        </span>
                        
                        {/* Show discount info if there are any savings */}
                        {getSavings(item.product) > 0 && (
                          <div className="flex flex-wrap items-center gap-x-2 mt-1">
                            <span className="text-xs md:text-sm text-admin-slate-500 line-through">
                              {currencySymbol} {formatPrice(item.product.regularPrice)}
                            </span>
                            <span className="text-xs px-1.5 py-0.5 bg-secondary-50 text-secondary-600 rounded-sm font-medium">
                              {item.product.discountType === 'percentage' && item.product.discountValue > 0
                                ? `${item.product.discountValue}% Off`
                                : `Save ${currencySymbol} ${formatPrice(getSavings(item.product))}`}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {/* Quantity controls */}
                    <div className="flex items-center border border-admin-slate-200 rounded-mobile">
                      <button 
                        onClick={() => handleQuantityChange(item._id, item.quantity - 1)}
                        className="px-2 md:px-3 py-1 border-r border-admin-slate-200 text-admin-slate-800 active:bg-admin-slate-100 transition-colors"
                        disabled={item.quantity <= 1}
                      >
                        -
                      </button>
                      <span className="px-2 md:px-3 py-1 min-w-[1.5rem] md:min-w-[2rem] text-center text-sm text-admin-slate-800">{item.quantity}</span>
                      <button 
                        onClick={() => handleQuantityChange(item._id, item.quantity + 1)}
                        className="px-2 md:px-3 py-1 border-l border-admin-slate-200 text-admin-slate-800 active:bg-admin-slate-100 transition-colors"
                        disabled={item.quantity >= (item.product.stock || 99)}
                      >
                        +
                      </button>
                    </div>
                    
                    {/* Item subtotal */}
                    <div className="w-16 md:w-24 text-right text-sm md:text-base font-medium text-primary-600">
                      {currencySymbol} {formatPrice(getEffectivePrice(item.product) * item.quantity)}
                    </div>
                    
                    {/* Remove button */}
                    <button 
                      onClick={() => handleRemoveItem(item._id)}
                      className="text-admin-slate-400 hover:text-secondary-500 active:text-secondary-700 ml-1.5 md:ml-2 active:scale-95 transition-all duration-300"
                      aria-label="Remove item"
                    >
                      <svg className="w-4 h-4 md:w-5 md:h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd"></path>
                      </svg>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
        
        {/* Order summary */}
        <div className="md:col-span-1">
          <div className="sticky top-36 rounded-card border border-gray-200 bg-white p-5">
            <h2 className="mb-4 text-lg font-bold">Order summary</h2>
            {(() => {
              const savings = items.reduce((t, item) => t + getSavings(item.product) * item.quantity, 0);
              const delivery = flatShipping;
              return (
                <>
                  <dl className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-gray-600">Items ({itemCount})</dt>
                      <dd className="font-medium text-gray-900">{formatMoney(totalValue + savings)}</dd>
                    </div>
                    {savings > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-gray-600">You save</dt>
                        <dd className="font-medium text-secondary-700">− {formatMoney(savings)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-gray-600">Delivery</dt>
                      <dd className="font-medium text-gray-900">{delivery > 0 ? formatMoney(delivery) : 'Free'}</dd>
                    </div>
                  </dl>
                  <div className="my-4 border-t border-gray-200" />
                  <div className="mb-5 flex items-baseline justify-between">
                    <span className="text-base font-semibold text-gray-900">Total</span>
                    <span className="font-heading text-2xl font-bold text-gray-900">{formatMoney(totalValue + delivery)}</span>
                  </div>
                </>
              );
            })()}
            <Link 
              to="/checkout" 
              className="btn-primary h-12 w-full text-[15px]"
            >
              Go to checkout
            </Link>
            
            <Link 
              to="/products" 
              className="btn-ghost mt-2 h-11 w-full"
            >
              Continue shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CartPage;
