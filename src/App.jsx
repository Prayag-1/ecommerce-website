import React, { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { queryClient } from './lib/queryClient';
import Layout from './components/layout/Layout';
import DashboardLayout from './components/layout/DashboardLayout';
import AdminLayout from './components/layout/AdminLayout';
import VendorLayout from './components/layout/VendorLayout';
const HomePage = lazy(() => import('./pages/HomePage'));
const FlashDealsPage = lazy(() => import('./pages/FlashDealsPage'));
const VideosPage = lazy(() => import('./pages/VideosPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const SetupPage = lazy(() => import('./pages/SetupPage'));
const SignupPage = lazy(() => import('./pages/SignupPage'));
const EmailVerificationPage = lazy(() => import('./pages/EmailVerificationPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const ServerErrorPage = lazy(() => import('./pages/ServerErrorPage'));
const WishlistPage = lazy(() => import('./pages/account/WishlistPage'));
const CartPage = lazy(() => import('./pages/CartPage'));
const BrandsPage = lazy(() => import('./pages/BrandsPage')); // Client-side brands page
const BrandDetailPage = lazy(() => import('./pages/BrandDetailPage')); // Brand detail page
const AllCategoriesPage = lazy(() => import('./pages/AllCategoriesPage')); // Import the AllCategoriesPage component
const AboutPage = lazy(() => import('./pages/AboutPage')); // Import the AboutPage component
// Import account pages
const DashboardPage = lazy(() => import('./pages/account/DashboardPage'));
const OrdersPage = lazy(() => import('./pages/account/OrdersPage'));
const OrderDetailPage = lazy(() => import('./pages/account/OrderDetailPage'));
const ProfilePage = lazy(() => import('./pages/account/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/account/SettingsPage'));
import { AuthProvider } from './contexts/AuthContext';
import PrivateRoute from './components/auth/PrivateRoute';
import AdminRoute from './components/auth/AdminRoute';
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const OrderSuccessPage = lazy(() => import('./pages/OrderSuccessPage'));

// Import admin pages
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const BlogPage = lazy(() => import('./pages/admin/BlogPage'));
const MediaPage = lazy(() => import('./pages/admin/MediaPage'));
const UsersPage = lazy(() => import('./pages/admin/UsersPage'));
const CustomersPage = lazy(() => import('./pages/admin/CustomersPage'));
const NotificationsPage = lazy(() => import('./pages/admin/NotificationsPage'));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage'));
const AdminOrderDetailPage = lazy(() => import('./pages/admin/AdminOrderDetailPage'));
const InvoicePrintPageWrapper = lazy(() => import('./pages/admin/InvoicePrintPage'));
const CartsPage = lazy(() => import('./pages/admin/CartsPage'));
const ProductsPage = lazy(() => import('./pages/admin/ProductsPage'));
const CreateProductPage = lazy(() => import('./pages/admin/CreateProductPage'));
const EditProductPage = lazy(() => import('./pages/admin/EditProductPage'));
const VendorCreateProductPage = lazy(() => import('./pages/vendor/CreateProductPage'));
const VendorEditVendorProductPage = lazy(() => import('./pages/vendor/EditProductPage'));
const ViewProductPage = lazy(() => import('./pages/admin/ViewProductPage')); // Import the ViewProductPage component
const CategoriesPage = lazy(() => import('./pages/admin/CategoriesPage'));
const AdminBrandsPage = lazy(() => import('./pages/admin/BrandsPage')); // Renamed to AdminBrandsPage
const VendorsPage = lazy(() => import('./pages/admin/VendorsPage'));
const CreateVendorPage = lazy(() => import('./pages/admin/CreateVendorPage'));
const VendorDetailsPage = lazy(() => import('./pages/admin/VendorDetailsPage'));
const VendorEditPage = lazy(() => import('./pages/admin/VendorEditPage'));
import { LoadingProvider } from './contexts/LoadingContext';
import VendorPageErrorBoundary from './components/error/VendorPageErrorBoundary';
const VendorOrdersPage = lazy(() => import('./pages/vendor/VendorOrdersPage'));
const VendorOrderDetailPage = lazy(() => import('./pages/vendor/VendorOrderDetailPage'));
const VendorProductsPage = lazy(() => import('./pages/vendor/ProductsPage'));
const InventoryPage = lazy(() => import('./pages/vendor/InventoryPage'));
const AdminSettings = lazy(() => import('./pages/admin/SettingsPage'));
const HomepageSettingsPage = lazy(() => import('./pages/admin/settings/HomepageSettingsPage'));
const NavigationSettingsPage = lazy(() => import('./pages/admin/settings/NavigationSettingsPage'));
const SeoSettingsPage = lazy(() => import('./pages/admin/settings/SeoSettingsPage'));
const SocialSettingsPage = lazy(() => import('./pages/admin/settings/SocialSettingsPage'));
const ContactSettingsPage = lazy(() => import('./pages/admin/settings/ContactSettingsPage'));
const EmailSettingsPage = lazy(() => import('./pages/admin/settings/EmailSettingsPage'));
const AttributesSettingsPage = lazy(() => import('./pages/admin/AttributesSettingsPage'));
const ReviewsPage = lazy(() => import('./pages/admin/ReviewsPage')); // Import ReviewsPage component
const AdminFlashDealsPage = lazy(() => import('./pages/admin/FlashDealsPage')); // Import AdminFlashDealsPage component
const AdminShowcasePage = lazy(() => import('./pages/admin/ShowcasePage'));

// Import vendor pages
const VendorLoginPage = lazy(() => import('./pages/vendor/LoginPage'));
const VendorDashboard = lazy(() => import('./pages/vendor/DashboardPage'));
const VendorReportsPage = lazy(() => import('./pages/vendor/ReportsPage'));
const VendorSettingsPage = lazy(() => import('./pages/vendor/SettingsPage'));
// Vendors view a product on its edit page (the admin view page uses the admin API)
const VendorProductRedirect = () => {
  const { id } = useParams();
  return <Navigate to={`/vendor/products/edit/${id}`} replace />;
};
const VendorForgotPasswordPage = lazy(() => import('./pages/vendor/ForgotPasswordPage'));
const VendorResetPasswordPage = lazy(() => import('./pages/vendor/ResetPasswordPage'));
import VendorRoute from './components/auth/VendorRoute';

// Import additional pages
const AllProductsPage = lazy(() => import('./pages/AllProductsPage'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage')); // Import the ProductDetailPage component
const CategoryDetailPage = lazy(() => import('./pages/CategoryDetailPage')); // Import the CategoryDetailPage component
const SearchPage = lazy(() => import('./pages/SearchPage')); // Import the SearchPage component
const RadixUIShowcasePage = lazy(() => import('./pages/RadixUIShowcasePage')); // Import the Radix UI showcase page
import { CacheProvider } from './contexts/CacheContext'; // Add import for CacheProvider
import { SearchProvider } from './contexts/SearchContext'; // Add import for SearchProvider
import { WishlistProvider } from './contexts/WishlistContext'; // Import WishlistProvider
import { CartProvider } from './contexts/CartContext'; // Import CartProvider
import { ChatProvider } from './contexts/ChatContext'; // Import ChatProvider
import { NotificationProvider } from './contexts/NotificationContext'; // Import NotificationProvider
import CartCleanupNotification from './components/cart/CartCleanupNotification'; // Import cart cleanup notification
import { ChatWidget } from './components/ui'; // Import ChatWidget
import { PageLoader } from './components/layout/SuspenseOutlet';
import RouteErrorBoundary from './components/error/RouteErrorBoundary';
import { useMetaPixelPageTracking } from './hooks/useMetaPixel'; // Import Meta Pixel hook

// Meta Pixel Page Tracker Component
function MetaPixelPageTracker() {
  useMetaPixelPageTracking();
  return null;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <CacheProvider>
          <AuthProvider>
            <MetaPixelPageTracker />
            <ChatProvider>
              <NotificationProvider>
                <WishlistProvider>
                  <CartProvider>
                    <LoadingProvider>
                      <SearchProvider>
                        <RouteErrorBoundary>
                        <Suspense fallback={<PageLoader />}>
                        <Routes>
                          {/* Main Website Routes */}
                          <Route element={<Layout />}>
                            {/* Public Routes */}
                            <Route path="/" element={<HomePage />} />
                            <Route path="/login" element={<LoginPage />} />
                            <Route path="/setup" element={<SetupPage />} />
                            <Route path="/signup" element={<SignupPage />} />
                            <Route path="/verify-email" element={<EmailVerificationPage />} />
                            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                            <Route path="/reset-password" element={<ResetPasswordPage />} />
                            <Route path="/category/:slug" element={<CategoryDetailPage />} />
                            <Route path="/categories" element={<AllCategoriesPage />} />
                            <Route path="/product/:slug" element={<ProductDetailPage />} />
                            <Route path="/products" element={<AllProductsPage />} />
                            <Route path="/brands" element={<BrandsPage />} />
                            <Route path="/brands/:slug" element={<BrandDetailPage />} />
                            <Route path="/about" element={<AboutPage />} />
                            <Route path="/flash-deals" element={<FlashDealsPage />} />
                            <Route path="/videos" element={<VideosPage />} />
                            <Route path="/search" element={<SearchPage />} />
                            <Route path="/ui-showcase" element={<RadixUIShowcasePage />} />
                            
                          {/* Protected Routes */}
                          <Route 
                            path="/cart" 
                            element={
                              <PrivateRoute requireVerification={true}>
                                <CartPage />
                              </PrivateRoute>
                            } 
                          />
                          <Route 
                            path="/checkout" 
                            element={
                              <PrivateRoute requireVerification={true}>
                                <CheckoutPage />
                              </PrivateRoute>
                            } 
                          />
                          <Route 
                            path="/order-success" 
                            element={
                              <PrivateRoute requireVerification={true}>
                                <OrderSuccessPage />
                              </PrivateRoute>
                            } 
                          />

                          {/* Dashboard Routes */}
                          <Route
                            path="/account"
                            element={
                              <PrivateRoute requireVerification={true}>
                                <DashboardLayout />
                              </PrivateRoute>
                            }
                          >
                            <Route index element={<DashboardPage />} />
                            <Route path="orders" element={<OrdersPage />} />
                            <Route path="orders/:id" element={<OrderDetailPage />} />
                            <Route path="wishlist" element={<WishlistPage />} />
                            <Route path="profile" element={<ProfilePage />} />
                            <Route path="settings" element={<SettingsPage />} />
                          </Route>

                          {/* Error Routes */}
                          <Route path="/server-error" element={<ServerErrorPage />} />
                          <Route path="*" element={<NotFoundPage />} />
                        </Route>

                        {/* Admin Routes - Separate from main layout */}
                        <Route
                          path="/admin"
                          element={
                            <AdminRoute>
                              <LoadingProvider>
                                <SearchProvider>
                                  <AdminLayout />
                                </SearchProvider>
                              </LoadingProvider>
                            </AdminRoute>
                          }
                        >
                          <Route index element={<AdminDashboard />} />
                          <Route path="products" element={<ProductsPage />} />
                          <Route path="products/create" element={<CreateProductPage />} />
                          <Route path="products/:id" element={<ViewProductPage />} />
                          <Route path="products/edit/:id" element={<EditProductPage />} />
                          <Route path="categories" element={<CategoriesPage />} />
                          <Route path="brands" element={<AdminBrandsPage />} />
                          <Route path="reviews" element={<ReviewsPage />} />
                          <Route path="flash-deals" element={<AdminFlashDealsPage />} />
                          <Route path="showcase" element={<AdminShowcasePage />} />
                          <Route 
                            path="vendors" 
                            element={
                              <VendorPageErrorBoundary>
                                <VendorsPage />
                              </VendorPageErrorBoundary>
                            } 
                          />
                          <Route 
                            path="vendors/create" 
                            element={
                              <VendorPageErrorBoundary>
                                <CreateVendorPage />
                              </VendorPageErrorBoundary>
                            } 
                          />
                          <Route 
                            path="vendors/:vendorId" 
                            element={
                              <VendorPageErrorBoundary>
                                <VendorDetailsPage />
                              </VendorPageErrorBoundary>
                            } 
                          />
                          <Route 
                            path="vendors/edit/:vendorId" 
                            element={
                              <VendorPageErrorBoundary>
                                <VendorEditPage />
                              </VendorPageErrorBoundary>
                            } 
                          />
                          <Route path="orders" element={<AdminOrdersPage />} />
                          <Route path="orders/:id" element={<AdminOrderDetailPage />} />
                          <Route path="carts" element={<CartsPage />} />
                          <Route path="customers" element={<CustomersPage />} />
                          <Route path="blog" element={<BlogPage />} />
                          <Route path="media" element={<MediaPage />} />
                          <Route path="users" element={<UsersPage />} />
                          <Route path="notifications" element={<NotificationsPage />} />
                          <Route path="settings" element={<AdminSettings />}>
                            <Route index element={<Navigate to="homepage" replace />} />
                            <Route path="homepage" element={<HomepageSettingsPage />} />
                            <Route path="navigation" element={<NavigationSettingsPage />} />
                            <Route path="seo" element={<SeoSettingsPage />} />
                            <Route path="social" element={<SocialSettingsPage />} />
                            <Route path="contact" element={<ContactSettingsPage />} />
                            <Route path="email" element={<EmailSettingsPage />} />
                            <Route path="attributes" element={<AttributesSettingsPage />} />
                          </Route>
                        </Route>

                        {/* Standalone Invoice Print Route - No Admin Layout */}
                        <Route
                          path="/admin/invoice-print/:id"
                          element={
                            <AdminRoute>
                              <InvoicePrintPageWrapper />
                            </AdminRoute>
                          }
                        />

                        {/* Vendor Routes */}
                        <Route path="/vendor/login" element={<VendorLoginPage />} />
                        <Route path="/vendor/forgot-password" element={<VendorForgotPasswordPage />} />
                        <Route path="/vendor/reset-password" element={<VendorResetPasswordPage />} />
                        <Route
                          path="/vendor"
                          element={
                            <VendorRoute>
                              <LoadingProvider>
                                <VendorLayout />
                              </LoadingProvider>
                            </VendorRoute>
                          }
                        >
                          <Route index element={<Navigate to="/vendor/dashboard" replace />} />
                          <Route path="dashboard" element={<VendorDashboard />} />
                          <Route path="products" element={<VendorProductsPage />} />
                          <Route path="products/create" element={<VendorCreateProductPage />} />
                          <Route path="products/edit/:id" element={<VendorEditVendorProductPage />} />
                          <Route path="products/:id" element={<VendorProductRedirect />} />
                          <Route path="orders" element={<VendorOrdersPage />} />
                          <Route path="orders/:id" element={<VendorOrderDetailPage />} />
                          <Route path="inventory" element={<InventoryPage />} />
                          <Route path="reports" element={<VendorReportsPage />} />
                          <Route path="profile" element={<Navigate to="/vendor/settings" replace />} />
                          <Route path="settings" element={<VendorSettingsPage />} />
                        </Route>
                      </Routes>
                      </Suspense>
                      </RouteErrorBoundary>
                    </SearchProvider>
                  </LoadingProvider>
                </CartProvider>
              </WishlistProvider>
            </NotificationProvider>
          </ChatProvider>
        </AuthProvider>
      </CacheProvider>
      
      {/* Global Cart Cleanup Notification */}
      <CartCleanupNotification />
      
      <ReactQueryDevtools initialIsOpen={false} />
    </Router>
  </QueryClientProvider>
  );
}

export default App;
