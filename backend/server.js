const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
require('dotenv').config();

require('./src/config/database'); // binds the models to PostgreSQL

const app = express();
const PORT = process.env.PORT || 5000;

// Import routes
const authRoutes = require('./src/routes/authRoutes');
const userRoutes = require('./src/routes/userRoutes');
const courseRoutes = require('./src/routes/courseRoutes');
const quizRoutes = require('./src/routes/quizRoutes');
const aiRoutes = require('./src/routes/aiRoutes');
const adminRoutes = require('./src/routes/adminRoutes');

// Import middleware
const { errorHandler, notFound } = require('./src/middleware/errorMiddleware');
const authMiddleware = require('./src/middleware/authMiddleware');

// Security middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"],
            upgradeInsecureRequests: null, // the server itself speaks plain HTTP behind a proxy
        },
    },
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 1000,
    message: {
        error: 'Too many requests from this IP, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

app.use('/api/', limiter);

// CORS configuration
const corsOptions = {
    origin: function (origin, callback) {
        const allowedOrigins = [
            process.env.CLIENT_URL,
            'http://localhost:3000',
            'http://localhost:5000',
        ];
        
        if (!origin || allowedOrigins.indexOf(origin) !== -1) {
            callback(null, true);
        } else {
            // No CORS headers: browsers block other sites, same-origin calls still work
            callback(null, false);
        }
    },
    credentials: true,
    optionsSuccessStatus: 200
};

app.use(cors(corsOptions));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Compression middleware
app.use(compression());

// Logging middleware
if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
} else if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('combined'));
}

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'UniMaster API is running',
        timestamp: new Date().toISOString()
    });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', authMiddleware.authenticate, userRoutes);
app.use('/api/courses', authMiddleware.authenticate, courseRoutes);
app.use('/api/quizzes', authMiddleware.authenticate, quizRoutes);
app.use('/api/ai', authMiddleware.authenticate, aiRoutes);
app.use('/api/admin', authMiddleware.authenticate, authMiddleware.requireAdmin, adminRoutes);

// Static file serving for uploads
app.use('/uploads', express.static('uploads'));

// The interface: same origin as the API, so no CORS and one thing to deploy
const root = path.join(__dirname, '..');
for (const folder of ['web', 'vendor', 'resources']) {
    app.use(`/${folder}`, express.static(path.join(root, folder)));
}
app.get('/', (req, res) => res.sendFile(path.join(root, 'index.html')));
app.get(/^\/(index|courses|quiz|profile|login)\.html$/, (req, res) => res.sendFile(path.join(root, `${req.params[0]}.html`)));

// Unknown routes, then errors (order matters: these must stay last)
app.use(notFound);
app.use(errorHandler);

// Listen only when run directly, so tests can import the app
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`UniMaster API listening on http://localhost:${PORT}`);
    });
}

module.exports = app;
