const winston = require('winston');

// Configure Winston logger
const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
    ),
    defaultMeta: { service: 'unimaster-api' },
    transports: [
        new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
        new winston.transports.File({ filename: 'logs/combined.log' }),
    ],
});

// Add console transport in development
if (process.env.NODE_ENV !== 'production') {
    logger.add(new winston.transports.Console({
        format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple()
        )
    }));
}

// Error handling middleware
const errorHandler = (err, req, res, next) => {
    // Log the error
    logger.error({
        message: err.message,
        stack: err.stack,
        method: req.method,
        url: req.originalUrl,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: req.user?.id
    });

    // Mongoose validation error
    if (err.name === 'ValidationError') {
        const errors = Object.values(err.errors).map(e => e.message);
        return res.status(400).json({
            error: 'Validation Error',
            message: 'Invalid input data',
            details: errors
        });
    }

    // Mongoose duplicate key error
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue)[0];
        return res.status(400).json({
            error: 'Duplicate Entry',
            message: `${field} already exists`
        });
    }

    // JWT authentication error
    if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({
            error: 'Authentication Error',
            message: 'Invalid token'
        });
    }

    // JWT expired error
    if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
            error: 'Authentication Error',
            message: 'Token expired'
        });
    }

    // Database connection error
    if (err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT') {
        return res.status(503).json({
            error: 'Service Unavailable',
            message: 'Database connection failed'
        });
    }

    // File upload error
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
            error: 'File Upload Error',
            message: 'File size too large'
        });
    }

    // Rate limiting error
    if (err.statusCode === 429) {
        return res.status(429).json({
            error: 'Rate Limit Exceeded',
            message: 'Too many requests, please try again later'
        });
    }

    // Default error response
    const statusCode = err.statusCode || err.status || 500;
    const message = err.message || 'Internal Server Error';

    // Don't leak error details in production
    const errorResponse = {
        error: 'Internal Server Error',
        message: process.env.NODE_ENV === 'production' ? 'Something went wrong' : message
    };

    // Add stack trace in development
    if (process.env.NODE_ENV === 'development') {
        errorResponse.stack = err.stack;
    }

    res.status(statusCode).json(errorResponse);
};

// 404 Not Found middleware
const notFound = (req, res) => {
    res.status(404).json({
        error: 'Not Found',
        message: `Cannot ${req.method} ${req.originalUrl}`
    });
};

// Async error wrapper
const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

// Validation error handler
const handleValidationError = (errors) => {
    const errorMessages = errors.array().map(error => ({
        field: error.param,
        message: error.msg,
        value: error.value
    }));

    const error = new Error('Validation failed');
    error.statusCode = 400;
    error.details = errorMessages;
    
    return error;
};

// Database error handler
const handleDatabaseError = (error) => {
    if (error.code === '23505') { // PostgreSQL unique violation
        const errorMessage = error.detail || 'Duplicate entry';
        const newError = new Error('Duplicate entry');
        newError.statusCode = 400;
        newError.details = errorMessage;
        return newError;
    }

    if (error.code === '23503') { // PostgreSQL foreign key violation
        const newError = new Error('Foreign key constraint violated');
        newError.statusCode = 400;
        return newError;
    }

    if (error.code === '23502') { // PostgreSQL not null violation
        const newError = new Error('Required field missing');
        newError.statusCode = 400;
        return newError;
    }

    return error;
};

module.exports = {
    errorHandler,
    notFound,
    asyncHandler,
    handleValidationError,
    handleDatabaseError,
    logger
};