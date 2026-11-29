import React, { useState, useEffect, Suspense } from 'react';
import ProductCard from '../components/ui/ProductCard';
import { Link } from 'react-router-dom';
import { FunnelIcon, XMarkIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import EmptyState from '../components/ui/EmptyState';
import { currencySymbol } from '../config/brand';
import { useProducts, useAllCategories, useAllBrands } from '../hooks/useAllProductsQueries';

// Price filter with its own draft state, so typing doesn't reload the
// product list (and lose focus) on every key; applied with the button
const PriceFilter = ({ value, onApply }) => {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value.min, value.max]); // eslint-disable-line react-hooks/exhaustive-deps
  const apply = (e) => { e?.preventDefault(); onApply(draft); };
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-900">Price ({currencySymbol})</h3>
      <div className="mt-3 flex items-center gap-2">
        <label className="sr-only" htmlFor="price-min">Minimum price</label>
        <input id="price-min" type="number" inputMode="numeric" min="0" placeholder="Min" className="input h-10 w-full text-sm"
          value={draft.min} onChange={(e) => setDraft(d => ({ ...d, min: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && apply(e)} />
        <span className="text-gray-400">–</span>
        <label className="sr-only" htmlFor="price-max">Maximum price</label>
        <input id="price-max" type="number" inputMode="numeric" min="0" placeholder="Max" className="input h-10 w-full text-sm"
          value={draft.max} onChange={(e) => setDraft(d => ({ ...d, max: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && apply(e)} />
      </div>
      <button type="button" onClick={apply} className="btn-outline mt-3 h-9 w-full text-sm">Apply price</button>
    </div>
  );
};

const SORT_OPTIONS = [
  ['newest', 'Newest first'],
  ['price-low', 'Price: low to high'],
  ['price-high', 'Price: high to low'],
  ['popular', 'Most popular']
];

const AllProductsPage = () => {
  // Scroll to top when component mounts
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // State for UI
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  
  // State for filters
  const [filters, setFilters] = useState({
    categories: [],
    priceRange: { min: '', max: '' },
    sortBy: 'newest',
    brands: [],
    page: 1,
    limit: 12
  });

  const handleFilterChange = (filterType, value) => {
    setFilters(prev => ({
      ...prev,
      [filterType]: value,
      // Reset to page 1 when filters change (except when changing page itself)
      ...(filterType !== 'page' && { page: 1 })
    }));
  };

  // Handle page change for pagination
  const handlePageChange = (newPage) => {
    setFilters(prev => ({
      ...prev,
      page: newPage
    }));
    window.scrollTo(0, 0); // Scroll to top when changing page
  };

  // Create a separate component for the content that uses React Query
  const AllProductsContent = () => {
    // React Query hooks with Suspense mode
    const { data: productsData } = useProducts(filters);
    const { data: categories } = useAllCategories();
    const { data: brands } = useAllBrands();

    const products = productsData?.products || [];
    const pagination = productsData?.pagination || { currentPage: 1, totalPages: 1, totalItems: 0 };

    const FilterSidebar = ({ isOpen, onClose }) => {
    return (
      <>
        {/* Mobile filter dialog */}
        <div
          className={`fixed inset-0 pt-[88px] z-40 lg:hidden ${isOpen ? '' : 'hidden'}`}
          role="dialog"
          aria-modal="true"
        >
          {/* Semi-transparent overlay */}
          <div className="fixed inset-0 z-40 bg-gray-900/50" onClick={onClose}></div>

          {/* Sidebar panel */}
          <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xs bg-white shadow-2xl">
            <div className="w-full h-full flex flex-col overflow-y-auto bg-white py-4 pb-12 scrollbar-admin">
              <div className="flex items-center justify-between px-4">
                <h2 className="text-lg font-heading font-medium text-admin-slate-800">Filters</h2>
                <button
                  type="button"
                  className="-mr-2 flex h-10 w-10 items-center justify-center rounded-mobile bg-white p-2 text-admin-slate-500 hover:bg-admin-slate-50 transition-colors duration-300"
                  onClick={onClose}
                >
                  <XMarkIcon className="h-6 w-6" />
                </button>
              </div>

              {/* Filters */}
              <form className="mt-4 px-4">
                {/* Categories */}
                <div className="border-t border-gray-200 pt-4">
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Categories</h3>
                  <div className="space-y-2 mt-2">
                    {categories.map((category) => (
                      <div key={category._id} className="flex items-center">
                        <input
                          id={`category-${category._id}`}
                          type="checkbox"
                          className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                          checked={filters.categories.includes(category._id)}
                          onChange={(e) => {
                            const newCategories = e.target.checked
                              ? [...filters.categories, category._id]
                              : filters.categories.filter(id => id !== category._id);
                            handleFilterChange('categories', newCategories);
                          }}
                        />
                        <label htmlFor={`category-${category._id}`} className="ml-3 text-sm text-gray-700">
                          {category.name}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-gray-200 pt-5">
                  <PriceFilter value={filters.priceRange} onApply={(v) => handleFilterChange('priceRange', v)} />
                </div>

                {/* Brands */}
                <div className="border-t border-gray-200 pt-4 mt-4">
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Brands</h3>
                  <div className="space-y-2 mt-2 max-h-48 overflow-y-auto scrollbar-admin">
                    {brands.map((brand) => (
                      <div key={brand._id} className="flex items-center">
                        <input
                          id={`brand-${brand._id}`}
                          type="checkbox"
                          className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                          checked={filters.brands.includes(brand._id)}
                          onChange={(e) => {
                            const newBrands = e.target.checked
                              ? [...filters.brands, brand._id]
                              : filters.brands.filter(id => id !== brand._id);
                            handleFilterChange('brands', newBrands);
                          }}
                        />
                        <label htmlFor={`brand-${brand._id}`} className="ml-3 text-sm text-gray-700">
                          {brand.name}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={onClose}
                    className="bg-primary-500 hover:bg-primary-600 active:bg-primary-700 text-white py-2 px-3.5 rounded-mobile text-sm font-medium transition duration-300 flex items-center shadow-sm"
                  >
                    Apply Filters
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </>
    );
  };

  const nameOf = (list, id) => list.find(x => x._id === id)?.name || 'Selected';
  const chips = [
    ...filters.categories.map(id => ({ key: 'c' + id, label: nameOf(categories, id), clear: () => handleFilterChange('categories', filters.categories.filter(x => x !== id)) })),
    ...filters.brands.map(id => ({ key: 'b' + id, label: nameOf(brands, id), clear: () => handleFilterChange('brands', filters.brands.filter(x => x !== id)) })),
    ...((filters.priceRange.min || filters.priceRange.max)
      ? [{ key: 'price', label: `${currencySymbol} ${filters.priceRange.min || 0} – ${filters.priceRange.max || 'any'}`, clear: () => handleFilterChange('priceRange', { min: '', max: '' }) }]
      : [])
  ];
  const clearAll = () => setFilters(prev => ({ ...prev, categories: [], brands: [], priceRange: { min: '', max: '' }, page: 1 }));

  return (
    <div className="min-h-screen">
      <div className="page-wrap py-8 md:py-10">
        {/* Page header */}
        <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
          <Link to="/" className="hover:text-primary-600">Home</Link>
          <span className="mx-2 text-gray-300">/</span>
          <span className="text-gray-700">All products</span>
        </nav>
        <div className="mt-2 mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="page-title">All products</h1>
            <p className="mt-1 text-sm text-gray-500">{pagination.totalItems} {pagination.totalItems === 1 ? 'product' : 'products'}</p>
          </div>
          <button
            type="button"
            className="btn-outline h-10 lg:hidden"
            onClick={() => setIsFilterOpen(true)}
          >
            <FunnelIcon className="h-4 w-4" /> Filters{chips.length > 0 && ` (${chips.length})`}
          </button>
        </div>

        {/* Sort dropdown - Mobile */}
        <div className="mb-4 lg:hidden">
          <label htmlFor="sort-mobile" className="sr-only">Sort by</label>
          <select
            id="sort-mobile"
            className="input h-11 text-sm"
            value={filters.sortBy}
            onChange={(e) => handleFilterChange('sortBy', e.target.value)}
          >
            {SORT_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>

        <div className="lg:grid lg:grid-cols-4 lg:gap-x-8">
          {/* Filter sidebar - Mobile is rendered outside the grid but controlled by isFilterOpen */}
          <FilterSidebar isOpen={isFilterOpen} onClose={() => setIsFilterOpen(false)} />
          
          {/* Filter sidebar - Desktop */}
          <aside className="hidden lg:block lg:col-span-1">
            <div className="sticky top-36 rounded-card border border-gray-200 bg-white p-5">
              <h2 className="mb-5 text-base font-bold">Filters</h2>
              <div className="hidden lg:block">
                <form className="space-y-6">
                  {/* Categories */}
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-3">Categories</h3>
                    <div className="space-y-2 mt-2">
                      {categories.map((category) => (
                        <div key={category._id} className="flex items-center">
                          <input
                            id={`desktop-category-${category._id}`}
                            type="checkbox"
                            className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                            checked={filters.categories.includes(category._id)}
                            onChange={(e) => {
                              const newCategories = e.target.checked
                                ? [...filters.categories, category._id]
                                : filters.categories.filter(id => id !== category._id);
                              handleFilterChange('categories', newCategories);
                            }}
                          />
                          <label htmlFor={`desktop-category-${category._id}`} className="ml-3 text-sm text-gray-700">
                            {category.name}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-gray-200 pt-5">
                    <PriceFilter value={filters.priceRange} onApply={(v) => handleFilterChange('priceRange', v)} />
                  </div>

                  {/* Brands */}
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-3">Brands</h3>
                    <div className="space-y-2 mt-2 max-h-64 overflow-y-auto scrollbar-admin pr-2">
                      {brands.map((brand) => (
                        <div key={brand._id} className="flex items-center">
                          <input
                            id={`desktop-brand-${brand._id}`}
                            type="checkbox"
                            className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                            checked={filters.brands.includes(brand._id)}
                            onChange={(e) => {
                              const newBrands = e.target.checked
                                ? [...filters.brands, brand._id]
                                : filters.brands.filter(id => id !== brand._id);
                              handleFilterChange('brands', newBrands);
                            }}
                          />
                          <label htmlFor={`desktop-brand-${brand._id}`} className="ml-3 text-sm text-gray-700">
                            {brand.name}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </aside>

          {/* Product grid */}
          <div className="lg:col-span-3">
            {/* Sort dropdown - Desktop */}
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {chips.map(chip => (
                <button key={chip.key} type="button" onClick={chip.clear} className="chip gap-1.5 border-primary-200 bg-primary-50 text-primary-700" aria-label={`Remove filter ${chip.label}`}>
                  {chip.label} <XMarkIcon className="h-3.5 w-3.5" />
                </button>
              ))}
              {chips.length > 0 && (
                <button type="button" onClick={clearAll} className="text-sm font-semibold text-gray-600 underline-offset-2 hover:text-primary-600 hover:underline">Clear all</button>
              )}
              <div className="ml-auto hidden items-center gap-2 lg:flex">
                <label htmlFor="sort-desktop" className="text-sm text-gray-500">Sort by</label>
                <select
                  id="sort-desktop"
                  className="input h-10 w-auto pr-9 text-sm"
                  value={filters.sortBy}
                  onChange={(e) => handleFilterChange('sortBy', e.target.value)}
                >
                  {SORT_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            </div>

            {products.length > 0 ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:gap-5">
                  {products.map((product) => (
                    <ProductCard key={product._id} product={product} />
                  ))}
                </div>
                
                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-center mt-8">
                    <nav className="relative z-0 inline-flex rounded-mobile shadow-sm -space-x-px" aria-label="Pagination">
                      <button
                        onClick={() => handlePageChange(pagination.currentPage - 1)}
                        disabled={pagination.currentPage === 1}
                        className={`relative inline-flex items-center px-2 py-2 rounded-l-mobile border border-gray-200 bg-white text-sm font-medium transition-colors duration-300 ${
                          pagination.currentPage === 1
                            ? 'text-admin-slate-300 cursor-not-allowed'
                            : 'text-admin-slate-500 hover:bg-admin-slate-50'
                        }`}
                      >
                        <span className="sr-only">Previous</span>
                        <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                          <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      </button>
                      
                      {/* First page */}
                      {pagination.currentPage > 2 && (
                        <button
                          onClick={() => handlePageChange(1)}
                          className="relative inline-flex items-center px-4 py-2 border border-gray-200 bg-white text-sm font-medium text-admin-slate-800 hover:bg-admin-slate-50 transition-colors duration-300"
                        >
                          1
                        </button>
                      )}
                      
                      {/* Ellipsis */}
                      {pagination.currentPage > 3 && (
                        <span className="relative inline-flex items-center px-4 py-2 border border-gray-200 bg-white text-sm font-medium text-admin-slate-500">
                          ...
                        </span>
                      )}
                      
                      {/* Current page and neighbors */}
                      {[...Array(pagination.totalPages)].map((_, i) => {
                        const pageNumber = i + 1;
                        // Show current page and one page before and after
                        if (
                          pageNumber === pagination.currentPage ||
                          pageNumber === pagination.currentPage - 1 ||
                          pageNumber === pagination.currentPage + 1
                        ) {
                          return (
                            <button
                              key={pageNumber}
                              onClick={() => handlePageChange(pageNumber)}
                              aria-current={pagination.currentPage === pageNumber ? "page" : undefined}
                              className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium transition-colors duration-300 ${
                                pagination.currentPage === pageNumber
                                  ? 'z-10 bg-primary-500 border-primary-500 text-white'
                                  : 'bg-white border-gray-200 text-admin-slate-800 hover:bg-admin-slate-50'
                              }`}
                            >
                              {pageNumber}
                            </button>
                          );
                        }
                        return null;
                      })}
                      
                      {/* Ellipsis */}
                      {pagination.currentPage < pagination.totalPages - 2 && (
                        <span className="relative inline-flex items-center px-4 py-2 border border-gray-200 bg-white text-sm font-medium text-admin-slate-500">
                          ...
                        </span>
                      )}
                      
                      {/* Last page */}
                      {pagination.currentPage < pagination.totalPages - 1 && (
                        <button
                          onClick={() => handlePageChange(pagination.totalPages)}
                          className="relative inline-flex items-center px-4 py-2 border border-gray-200 bg-white text-sm font-medium text-admin-slate-800 hover:bg-admin-slate-50 transition-colors duration-300"
                        >
                          {pagination.totalPages}
                        </button>
                      )}
                      
                      <button
                        onClick={() => handlePageChange(pagination.currentPage + 1)}
                        disabled={pagination.currentPage === pagination.totalPages}
                        className={`relative inline-flex items-center px-2 py-2 rounded-r-mobile border border-gray-200 bg-white text-sm font-medium transition-colors duration-300 ${
                          pagination.currentPage === pagination.totalPages
                            ? 'text-admin-slate-300 cursor-not-allowed'
                            : 'text-admin-slate-500 hover:bg-admin-slate-50'
                        }`}
                      >
                        <span className="sr-only">Next</span>
                        <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                          <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </nav>
                  </div>
                )}
              </>
            ) : (
              <EmptyState
                icon={MagnifyingGlassIcon}
                title="No products match these filters"
                text={chips.length ? 'Try removing a filter or widening the price range.' : 'New products will appear here as soon as they are added.'}
                onActionClick={chips.length ? clearAll : undefined}
                actionText={chips.length ? 'Clear all filters' : undefined}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Skeleton loading fallback for Suspense
const LoadingFallback = () => (
  <div className="bg-admin-slate-50 min-h-screen">
    <div className="page-wrap sm:px-6 md:px-8 py-6 sm:py-8 md:py-10">
      {/* Page header skeleton */}
      <div className="flex items-center justify-between mb-6">
        <div className="h-8 bg-admin-slate-200 rounded w-48 animate-pulse"></div>
        <div className="lg:hidden h-10 w-10 bg-admin-slate-200 rounded animate-pulse"></div>
      </div>

      {/* Sort dropdown skeleton - Mobile */}
      <div className="mb-4 lg:hidden">
        <div className="w-full h-12 bg-admin-slate-200 rounded animate-pulse"></div>
      </div>

      <div className="lg:grid lg:grid-cols-4 lg:gap-x-8">
        {/* Filter sidebar skeleton - Desktop */}
        <aside className="hidden lg:block lg:col-span-1">
          <div className="sticky top-24 bg-white rounded-mobile-lg border border-gray-200 p-4">
            <div className="h-6 bg-admin-slate-200 rounded w-20 mb-4 animate-pulse"></div>
            <div className="space-y-6">
              {[...Array(3)].map((_, index) => (
                <div key={index}>
                  <div className="h-4 bg-admin-slate-200 rounded w-24 mb-2 animate-pulse"></div>
                  <div className="space-y-2">
                    {[...Array(4)].map((_, i) => (
                      <div key={i} className="flex items-center">
                        <div className="h-4 w-4 bg-admin-slate-200 rounded animate-pulse"></div>
                        <div className="ml-3 h-3 bg-admin-slate-200 rounded w-20 animate-pulse"></div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Product grid skeleton */}
        <div className="lg:col-span-3">
          {/* Sort dropdown skeleton - Desktop */}
          <div className="hidden lg:flex justify-end mb-4">
            <div className="h-12 w-48 bg-admin-slate-200 rounded animate-pulse"></div>
          </div>

          {/* Product grid skeleton */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 md:gap-6">
            {[...Array(9)].map((_, index) => (
              <div key={index} className="animate-pulse bg-white rounded-mobile-lg border border-gray-200 p-3">
                <div className="bg-admin-slate-200 h-40 xs:h-44 sm:h-48 md:h-52 lg:h-56 rounded-mobile mb-3"></div>
                <div className="h-4 bg-admin-slate-200 rounded w-3/4 mb-2"></div>
                <div className="h-4 bg-admin-slate-200 rounded w-1/2 mb-2"></div>
                <div className="h-5 bg-admin-slate-200 rounded w-20"></div>
              </div>
            ))}
          </div>

          {/* Pagination skeleton */}
          <div className="flex items-center justify-center mt-8">
            <div className="flex space-x-1">
              {[...Array(5)].map((_, index) => (
                <div key={index} className="h-10 w-10 bg-admin-slate-200 rounded animate-pulse"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
);

return (
  <Suspense fallback={<LoadingFallback />}>
    <AllProductsContent />
  </Suspense>
);
};

export default AllProductsPage;