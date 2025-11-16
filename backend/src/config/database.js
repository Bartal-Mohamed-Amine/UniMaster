const knex = require('knex');
const { Model } = require('objection');

// Database configuration
const dbConfig = {
    client: 'postgresql',
    connection: {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        database: process.env.DB_NAME || 'unimaster_db',
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || '',
        ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
    },
    migrations: {
        directory: './migrations',
        tableName: 'knex_migrations'
    },
    seeds: {
        directory: './seeds'
    },
    pool: {
        min: 2,
        max: 10,
        acquireTimeoutMillis: 60000,
        timeoutMillis: 5000,
        reapIntervalMillis: 1000,
        createRetryIntervalMillis: 200,
    },
    acquireConnectionTimeout: 60000,
    timeout: 5000,
    enableQueryLogging: process.env.NODE_ENV === 'development'
};

// Create knex instance
const db = knex(dbConfig);

// Bind Objection.js to Knex
Model.knex(db);

// Test database connection
const testConnection = async () => {
    try {
        await db.raw('SELECT 1');
        console.log('✅ Database connected successfully');
        return true;
    } catch (error) {
        console.error('❌ Database connection failed:', error.message);
        return false;
    }
};

// Initialize database
const initializeDatabase = async () => {
    try {
        const connected = await testConnection();
        if (connected) {
            console.log('🗄️ Database initialized successfully');
        } else {
            console.error('Failed to initialize database');
            process.exit(1);
        }
    } catch (error) {
        console.error('Database initialization error:', error);
        process.exit(1);
    }
};

module.exports = {
    db,
    dbConfig,
    testConnection,
    initializeDatabase
};