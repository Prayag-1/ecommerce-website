import React from 'react';
import { useProductsByIds } from '../../hooks/useHomepageQueries';
import ProductCard from '../ui/ProductCard';
import SectionHeader from '../ui/SectionHeader';

const BrandSections = ({ brandSections = [], isLoading = false }) => {
  // Extract all product IDs from brand sections
  const allProductIds = brandSections.flatMap(section => 
    section.productIds?.filter(id => id && typeof id === 'string') || []
  );

  // Fetch products for all brand sections
  const {
    data: allProducts = [],
    isLoading: isProductsLoading
  } = useProductsByIds(allProductIds, allProductIds.length > 0);

  // Create a map of product ID to product object for quick lookup
  const productsMap = React.useMemo(() => {
    const map = new Map();
    allProducts.forEach(product => {
      map.set(product._id, product);
    });
    return map;
  }, [allProducts]);

  if (isLoading || isProductsLoading) {
    return (
      <section className="py-8 md:py-10">
        <div className="page-wrap">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded mb-4 max-w-md"></div>
            <div className="h-4 bg-gray-200 rounded mb-8 max-w-lg"></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-gray-200 h-64 rounded-lg"></div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!brandSections || brandSections.length === 0) {
    return null;
  }

  return (
    <>
      {brandSections.map((section, index) => {
        const sectionProducts = section.productIds
          ?.map(id => productsMap.get(id))
          .filter(Boolean) || [];

        if (sectionProducts.length === 0) {
          return null;
        }

        return (
          <section key={`${section.brandId}-${index}`} className="py-8 md:py-10">
            <div className="page-wrap">
              <SectionHeader title={section.brandName} actionTo={section.brandSlug ? `/brands/${section.brandSlug}` : '/brands'} action="View all" />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {sectionProducts.slice(0, 4).map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
};

export default BrandSections; 