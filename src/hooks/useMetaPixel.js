import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  trackPageView,
  trackViewContent,
  trackAddToCart,
  trackInitiateCheckout,
  trackPurchase,
  trackAddToWishlist,
  trackSearch,
  trackLead,
  trackCompleteRegistration,
  trackCustomEvent
} from '../utils/metaPixel';

/**
 * Hook to track page views automatically when route changes
 */
export const useMetaPixelPageTracking = () => {
  const location = useLocation();

  useEffect(() => {
    trackPageView();
  }, [location.pathname]);
};

/**
 * Hook to provide Meta Pixel tracking functions
 */
export const useMetaPixel = () => {
  return {
    trackPageView: () => trackPageView(),
    trackViewContent: (data) => {
      trackViewContent(data);
    },
    trackAddToCart: (data) => {
      trackAddToCart(data);
    },
    trackInitiateCheckout: (data) => {
      trackInitiateCheckout(data);
    },
    trackPurchase: (data) => {
      trackPurchase(data);
    },
    trackAddToWishlist: (data) => {
      trackAddToWishlist(data);
    },
    trackSearch: (data) => {
      trackSearch(data);
    },
    trackLead: (data) => {
      trackLead(data);
    },
    trackCompleteRegistration: (data) => {
      trackCompleteRegistration(data);
    },
    trackCustomEvent: (eventName, data) => {
      trackCustomEvent(eventName, data);
    }
  };
};
