const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const { sanitizeInput } = require('./middleware/sanitize.middleware');
const morgan = require('morgan');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/error.middleware');
const path = require('path');

// Load env vars
dotenv.config();


// Connect to database
connectDB();

const app = express();

// Trust the reverse proxy (Apache/Nginx on the same machine by default) so
// rate limits see the real client IP. Set TRUST_PROXY to change this.
app.set('trust proxy', process.env.TRUST_PROXY || 'loopback');

// Security headers. Uploaded images are loaded by the storefront from
// another origin, so resources must be allowed cross-origin.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(compression());

// Body parser (file uploads go through multer, not these)
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ limit: '2mb', extended: true }));

// Strip MongoDB operator keys from body, query and params
app.use(sanitizeInput);

// CORS: only the storefront/admin origins may call the API from a browser.
// CORS_ORIGINS is a comma-separated list; otherwise the known site URLs are used.
const allowedOrigins = (process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',')
  : [process.env.CLIENT_URL, process.env.PRODUCTION_URL, process.env.VERCEL_URL, process.env.NETLIFY_URL]
).map(o => (o || '').trim().replace(/\/+$/, '')).filter(Boolean);

if (allowedOrigins.length === 0) {
  console.warn('CORS_ORIGINS is not set: allowing requests from any origin. Set it before going live.');
}
app.use(cors({
  origin: allowedOrigins.length === 0 ? true : allowedOrigins
}));

// Rate limits on sign-in, OTP and password-reset endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT) || 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, error: 'Too many attempts. Please try again in 15 minutes.' }
});
app.use([
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/verify-email',
  '/api/auth/resend-verification',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/vendors/login',
  '/api/vendors/forgot-password',
  '/api/vendors/reset-password'
], authLimiter);

// Dev logging middleware
if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
}

// Serve static files
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads'), {
  dotfiles: 'deny',
  setHeaders: (res) => {
    // Never let the browser guess a different content type for uploads
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
}));

// Mount routers
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/users', require('./routes/users.routes'));
app.use('/api/media', require('./routes/media.routes'));
app.use('/api/vendors', require('./routes/vendor.routes'));
app.use('/api/categories', require('./routes/category.routes'));
app.use('/api/brands', require('./routes/brand.routes'));
app.use('/api/products', require('./routes/product.routes'));
app.use('/api/settings', require('./routes/settings.routes'));
app.use('/api/admin/settings', require('./routes/admin-settings.routes'));
app.use('/api/admin/settings/attributes', require('./routes/admin-attribute-settings.routes'));
app.use('/api', require('./routes/review.routes')); // Mount review routes
app.use('/api/wishlist', require('./routes/wishlist.routes')); // Mount wishlist routes
app.use('/api/cart', require('./routes/cart.routes')); // Mount cart routes
app.use('/api/search', require('./routes/search.routes')); // Mount search routes
app.use('/api/orders', require('./routes/order.routes')); // Mount order routes
app.use('/api/chat', require('./routes/chat.routes')); // Mount chat routes
app.use('/api/notifications', require('./routes/notification.routes')); // Mount notification routes
app.use('/api/flash-deals', require('./routes/flashDeal.routes')); // Mount flash deals routes
// Test routes: development only, admins only
if (process.env.NODE_ENV === 'development') {
  const { protect, authorize } = require('./middleware/auth.middleware');
  app.use('/api/test', protect, authorize('admin'), require('./routes/test.routes'));
}

// Error handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
const MAX_PORT_ATTEMPTS = 10;

const startServer = (port) => {
    try {
        const server = app.listen(port, () => {
            console.log(`Server running in ${process.env.NODE_ENV} mode on port ${port}`);
        });

        server.on('error', (e) => {
            if (e.code === 'EADDRINUSE') {
                console.log(`Port ${port} is busy, trying port ${port + 1}...`);
                if (port - PORT < MAX_PORT_ATTEMPTS) {
                    startServer(port + 1);
                } else {
                    console.error('Could not find an available port. Please free up some ports or specify a different port in .env');
                    process.exit(1);
                }
            } else {
                console.error('Server error:', e);
                process.exit(1);
            }
        });
    } catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
};

startServer(PORT);