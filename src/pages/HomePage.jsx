import React, { useEffect, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import BrandHero from "../components/layout/BrandHero";
import StoriesBar from "../components/showcase/StoriesBar";
import HomeBenefits from "../components/home/HomeBenefits";
import DealsSection from "../components/home/DealsSection";
import EmptyState from "../components/ui/EmptyState";
import { Store } from "lucide-react";
import api from "../services/api";


// Import Swiper React components
import { Swiper, SwiperSlide } from "swiper/react";
// Import Swiper styles
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
// Import required Swiper modules
import { Navigation, Pagination, Autoplay } from "swiper/modules";

// Import Radix UI components
import * as Separator from "@radix-ui/react-separator";
import * as Tooltip from "@radix-ui/react-tooltip";
import * as Progress from "@radix-ui/react-progress";
import * as AspectRatio from "@radix-ui/react-aspect-ratio";
import { Button } from "../components/ui/button";

// Import React Query hooks
import {
  useHomepageSettings,
  useCategories,
  useFeaturedCategories,
  useBrands,
  useProductsByIds,
} from "../hooks/useHomepageQueries";

// Import custom section components
import FeaturedProductsSection from "../components/products/FeaturedProductsSection";
import NewArrivalsSection from "../components/products/NewArrivalsSection";
import FeaturedCategoriesSection from "../components/categories/FeaturedCategoriesSection";
import CategorySections from "../components/categories/CategorySections";
import BrandsSection from "../components/brands/BrandsSection";
import BrandSections from "../components/brands/BrandSections";
import HomePageSkeleton from "../components/ui/HomePageSkeleton";
import HomePageErrorBoundary from "../components/error/HomePageErrorBoundary";
import { SEOHead } from '../components/seo';
import brand from '../config/brand';




// Add custom CSS styles for Swiper
const useCategorySwiperStyles = () => {
  useEffect(() => {
    if (typeof document !== "undefined") {
      const style = document.createElement("style");
      style.textContent = `
        .category-swiper {
          padding-bottom: 35px !important;
        }
        .category-swiper .swiper-pagination {
          bottom: 0 !important;
        }
        .category-swiper .swiper-slide {
          height: auto;
        }
      `;
      document.head.appendChild(style);
    }
  }, []);
};

// HomePage Content Component
const HomePageContent = () => {
  // Scroll to top when component mounts
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Apply custom swiper styles
  useCategorySwiperStyles();

  // React Query hooks
  const {
    data: homepageData,
    isLoading: isHomepageLoading,
    error: homepageError,
  } = useHomepageSettings();

  const {
    data: categoriesApiData,
    isLoading: isCategoriesLoading,
    error: categoriesError,
  } = useCategories();

  const {
    data: featuredCategoriesData,
    isLoading: isFeaturedCategoriesLoading,
    error: featuredCategoriesError,
  } = useFeaturedCategories();

  const {
    data: brands,
    isLoading: isBrandsLoading,
    error: brandsError,
  } = useBrands();

  // Extract data from homepage settings
  const homepageSettings = homepageData?.settings || {
    featuredProductsTitle: "Featured",
    featuredProductsSubtitle: "Hand-picked by the store",
    newArrivalsTitle: "New arrivals",
    newArrivalsSubtitle: "Just added",
    showBrands: true,
  };

  const heroSlides = homepageData?.heroSlides || [];
  const featuredCategories =
    homepageData?.featuredCategories &&
    homepageData.featuredCategories.length > 0
      ? homepageData.featuredCategories
      : featuredCategoriesData || [];

  // Extract category and brand sections from homepage data
  const categorySections = homepageData?.categorySections || [];
  const brandSections = homepageData?.brandSections || [];

  // Featured products query - add safety check for valid IDs
  const featuredProductIds =
    homepageData?.selectedProducts?.featured?.filter(
      (id) => id && typeof id === "string"
    ) || [];
  const {
    data: dynamicFeaturedProducts = [],
    isLoading: isFeaturedProductsLoading,
  } = useProductsByIds(featuredProductIds, featuredProductIds.length > 0);

  // New arrivals query - add safety check for valid IDs
  const newArrivalProductIds =
    homepageData?.selectedProducts?.newArrivals?.filter(
      (id) => id && typeof id === "string"
    ) || [];
  const { data: dynamicNewArrivals = [], isLoading: isNewArrivalsLoading } =
    useProductsByIds(newArrivalProductIds, newArrivalProductIds.length > 0);

  // Calculate overall loading state
  const isLoading = isHomepageLoading || isCategoriesLoading || isFeaturedCategoriesLoading || isBrandsLoading;

  // Check for any errors
  const hasErrors = homepageError || categoriesError || featuredCategoriesError || brandsError;

  // Prepare data with fallbacks for consistent prop passing
  const brandsData = brands || [];
  const categoriesData = featuredCategories || [];
  const featuredProductsData = dynamicFeaturedProducts || [];
  const newArrivalsData = dynamicNewArrivals || [];
  // Until the admin picks featured categories/products, show the store's own
  // top-level categories and newest products so a new store never looks empty
  const shopCategories = categoriesData.length ? categoriesData : (categoriesApiData?.topLevelCategories || []);
  const { data: latestProducts = [], isLoading: isLatestLoading } = useQuery({
    queryKey: ['products', 'latest-home'],
    queryFn: async () => (await api.get('/products', { params: { limit: 8 } })).data?.data?.products || [],
    enabled: featuredProductIds.length === 0,
    staleTime: 5 * 60 * 1000
  });
  const homeProducts = featuredProductIds.length > 0 ? featuredProductsData : latestProducts;
  const catalogueEmpty = !isLoading && !isLatestLoading && !isFeaturedProductsLoading
    && homeProducts.length === 0 && shopCategories.length === 0;

  // Early return for errors (optional - can be removed if you want to show fallback data even on errors)
  if (hasErrors && !isLoading) {
    console.warn("Some data failed to load:", {
      homepageError,
      categoriesError,
      featuredCategoriesError,
      brandsError,
    });
    // Continue rendering with fallback data rather than showing error state
  }

  // Mobile optimization utility classes
  const mobileClasses = {
    sectionPadding: "py-4 md:py-12",
    container: "px-2 md:px-4",
    headerText: "text-lg md:text-2xl font-bold",
    subheaderText: "text-xs md:text-sm text-gray-600",
    linkText: "text-xs md:text-sm text-primary-500",
    cardPadding: "p-2 md:p-4",
    buttonText: "text-xs md:text-sm",
    regularText: "text-xs md:text-base",
    smallText: "text-[10px] md:text-xs",
  };

  // Category Skeleton Loader Component
  const CategorySkeletonLoader = () => {
    return (
      <div className="bg-white rounded-mobile-lg border border-gray-200 overflow-hidden flex flex-col items-center p-3 xs:p-4">
        <div className="w-16 h-16 xs:w-20 xs:h-20 rounded-full bg-gray-200 animate-pulse mb-3"></div>
        <div className="h-4 bg-gray-200 animate-pulse w-3/4 rounded-full mb-2"></div>
        <div className="h-3 bg-gray-200 animate-pulse w-1/2 rounded-full"></div>
      </div>
    );
  };

  // Flash Deal Card Component with Radix UI
  const renderPageContent = () => {
    return (
      <>
        <SEOHead 
          title={brand.seo.defaultTitle}
          description={brand.hero.subtitle}
          type="website"
        />
        
        {/* Hero Section */}
        <div className="w-full">
          {heroSlides.length > 0 ? (
            <Swiper
              modules={[Navigation, Pagination, Autoplay]}
              spaceBetween={0}
              slidesPerView={1}
              navigation
              pagination={{ clickable: true }}
              autoplay={{ delay: 5000, disableOnInteraction: false }}
              className="hero-swiper"
            >
              {heroSlides.map((slide, index) => {
                const image = (
                  <img
                    src={slide.image}
                    alt={slide.title || `${brand.name} banner ${index + 1}`}
                    className="w-full h-40 xs:h-48 sm:h-64 md:h-80 lg:h-96 object-cover"
                    loading={index === 0 ? 'eager' : 'lazy'}
                  />
                );
                // Banners with a link set in Homepage settings are clickable
                const link = (slide.link || '').trim();
                return (
                  <SwiperSlide key={slide._id || index}>
                    <div className="relative">
                      {link.startsWith('/') ? (
                        <Link to={link} className="block">{image}</Link>
                      ) : /^https?:\/\//.test(link) ? (
                        <a href={link} className="block" rel="noopener noreferrer">{image}</a>
                      ) : image}
                    </div>
                  </SwiperSlide>
                );
              })}
            </Swiper>
          ) : (
            // No banner images yet: show the store's own branded banner
            <BrandHero products={homeProducts} categories={shopCategories} />
          )}
        </div>

        {/* What the store promises (only things the app actually does) */}
        <HomeBenefits />

        {/* Stories (managed in Admin > Stories & Videos) */}
        <StoriesBar />

        {catalogueEmpty ? (
          <section className="py-14 md:py-20">
            <div className="page-wrap max-w-2xl">
              <EmptyState
                icon={Store}
                title="Our shelves are being stocked"
                text="Products will appear here as soon as the store adds them. Please check back soon."
              />
            </div>
          </section>
        ) : (
          <>
            {/* Categories */}
            <FeaturedCategoriesSection
              categories={shopCategories}
              isLoading={isLoading || isCategoriesLoading}
            />

            {/* Live flash deals (hidden when there are none) */}
            <DealsSection />

            {/* Featured products, or the newest until the admin picks some */}
            <FeaturedProductsSection
              title={featuredProductIds.length > 0 ? homepageSettings.featuredProductsTitle : 'Just in'}
              subtitle={featuredProductIds.length > 0 ? homepageSettings.featuredProductsSubtitle : 'The newest things in the store'}
              products={homeProducts}
              isLoading={isLoading || isFeaturedProductsLoading || (featuredProductIds.length === 0 && isLatestLoading)}
            />

            {/* Wide banner from Homepage settings */}
            {homepageSettings.showBanner && homepageSettings.bannerImage && (
              <section className="pb-4">
                <div className="page-wrap">
                  <div className="relative aspect-[16/5] w-full overflow-hidden rounded-panel border border-gray-200 md:aspect-[16/4]">
                    <img src={homepageSettings.bannerImage} alt={`${brand.name} banner`} className="h-full w-full object-cover" />
                  </div>
                </div>
              </section>
            )}

            {/* Admin-curated category rows */}
            <CategorySections categorySections={categorySections} isLoading={isLoading} />

            {/* Brands */}
            {homepageSettings.showBrands !== false && (
              <BrandsSection brands={brandsData} isLoading={isLoading || isBrandsLoading} />
            )}

            {/* Admin-curated brand rows */}
            <BrandSections brandSections={brandSections} isLoading={isLoading} />

            {/* New arrivals picked in Homepage settings */}
            <NewArrivalsSection
              title={homepageSettings.newArrivalsTitle}
              subtitle={homepageSettings.newArrivalsSubtitle}
              products={newArrivalsData}
              isLoading={isLoading || isNewArrivalsLoading}
            />
          </>
        )}
      </>
    );
  };

  return renderPageContent();
};

// Main HomePage component with Suspense and Error Boundary
const HomePage = () => {
  return (
    <HomePageErrorBoundary>
      <Suspense fallback={<HomePageSkeleton />}>
        <HomePageContent />
      </Suspense>
    </HomePageErrorBoundary>
  );
};

 

export default HomePage;
