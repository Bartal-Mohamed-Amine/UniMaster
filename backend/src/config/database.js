const knex = require('knex');
const { Model } = require('objection');

const knexfile = require('../../knexfile');

const dbConfig = knexfile[process.env.NODE_ENV] || knexfile.development;

// Create knex instance
const db = knex(dbConfig);

// Bind Objection.js to Knex
Model.knex(db);

// Test database connection
const testConnection = async () => {
    try {
        await db.raw('SELECT 1');
        return true;
    } catch (error) {
        console.error('Database connection failed:', error.message);
        return false;
    }
};

module.exports = { db, testConnection };
