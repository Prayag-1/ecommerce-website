const ErrorHandler = (err, req, res, next) => {
    console.error(err.stack);

    // Mongoose duplicate key error
    if (err.code === 11000) {
        return res.status(400).json({
            success: false,
            message: 'Duplicate field value entered'
        });
    }

    // Upload errors: rejected file type (from a fileFilter) or multer limits
    if (err.name === 'MulterError' || /^(Invalid file type|Only .* allowed)/.test(err.message || '')) {
        return res.status(400).json({
            success: false,
            error: err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : err.message
        });
    }

    // A malformed id in the URL (e.g. /api/orders/abc): nothing to find
    if (err.name === 'CastError' && err.kind === 'ObjectId') {
        return res.status(404).json({
            success: false,
            message: 'Not found'
        });
    }

    // Mongoose validation error
    if (err.name === 'ValidationError') {
        const message = Object.values(err.errors).map(val => val.message);
        return res.status(400).json({
            success: false,
            message
        });
    }

    res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || 'Server Error'
    });
};

module.exports = ErrorHandler;