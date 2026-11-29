// Load env vars before anything reads them, then check them
require('dotenv').config();
require('./config/env');

// A forgotten .catch() somewhere (an email that failed to send, say) must not
// take the whole API down: log it and keep serving
process.on('unhandledRejection', (reason) => {
    console.error('Unhandled promise rejection:', reason instanceof Error ? reason.stack : reason);
});

const connectDB = require('./config/db');
const app = require('./app');

// Connect to database, then print the first-run setup code if there is no admin yet
connectDB().then(() => {
    require('./controllers/setup.controller').announceSetupIfNeeded();
    // Cancel orders whose rejected payment was never resubmitted
    require('./services/paymentAutoCancel').startPaymentAutoCancel();
});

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