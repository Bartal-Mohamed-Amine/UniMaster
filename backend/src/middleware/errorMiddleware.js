const winston = require('winston');
const { ValidationError } = require('objection');

const PG_ERRORS = {
    '23505': { status: 409, message: 'This record already exists' },
    '23503': { status: 400, message: 'A referenced record does not exist' },
    '23502': { status: 400, message: 'A required field is missing' },
    '22P02': { status: 400, message: 'Invalid identifier format' }
};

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
if (!['production', 'test'].includes(process.env.NODE_ENV)) {
    logger.add(new winston.transports.Console({
        format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple()
        )
    }));
}

// Error handling middleware
const errorHandler = (err, req, res, next) => {
    logger.error({
        message: err.message,
        stack: err.stack,
        method: req.method,
        url: req.originalUrl,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: req.user?.id
    });

    // Objection model validation
    if (err instanceof ValidationError) {
        return res.status(400).json({
            error: 'Validation Error',
            message: err.message,
            details: err.data
        });
    }

    // PostgreSQL constraint and format errors
    // (Objection wraps the driver error and keeps it in nativeError)
    const pgError = PG_ERRORS[err.nativeError?.code || err.code];
    if (pgError) {
        return res.status(pgError.status).json({
            error: 'Database Constraint',
            message: pgError.message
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
    if (err.code === 'FILE_TYPE') {
        return res.status(400).json({ error: 'File Upload Error', message: err.message });
    }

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
        error: statusCode < 500 ? 'Request Error' : 'Internal Server Error',
        message: statusCode >= 500 && process.env.NODE_ENV === 'production' ? 'Something went wrong' : message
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

module.exports = {
    errorHandler,
    notFound,
    asyncHandler,
    logger
};
