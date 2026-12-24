const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// Never fall back to a built-in secret: anyone could forge tokens with it
const requireSecret = (name) => {
    if (!process.env[name]) {
        throw new Error(`${name} must be set (see .env.example)`);
    }
    return process.env[name];
};

// JWT Configuration
const JWT_SECRET = requireSecret('JWT_SECRET');
const JWT_REFRESH_SECRET = requireSecret('JWT_REFRESH_SECRET');
const JWT_EXPIRE = process.env.JWT_EXPIRE || '7d';
const JWT_REFRESH_EXPIRE = process.env.JWT_REFRESH_EXPIRE || '30d';
const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS) || 12;

// Generate JWT Token
const generateToken = (payload) => {
    return jwt.sign(payload, JWT_SECRET, {
        expiresIn: JWT_EXPIRE,
        issuer: 'unimaster.edu'
    });
};

// Generate Refresh Token
const generateRefreshToken = (payload) => {
    return jwt.sign(payload, JWT_REFRESH_SECRET, {
        expiresIn: JWT_REFRESH_EXPIRE,
        issuer: 'unimaster.edu'
    });
};

// Verify JWT Token
const verifyToken = (token) => {
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch (error) {
        throw new Error('Invalid or expired token');
    }
};

// Verify Refresh Token
const verifyRefreshToken = (token) => {
    try {
        return jwt.verify(token, JWT_REFRESH_SECRET);
    } catch (error) {
        throw new Error('Invalid or expired refresh token');
    }
};

// Hash Password
const hashPassword = async (password) => {
    try {
        return await bcrypt.hash(password, BCRYPT_ROUNDS);
    } catch (error) {
        throw new Error('Password hashing failed');
    }
};

// Compare Password
const comparePassword = async (password, hashedPassword) => {
    try {
        return await bcrypt.compare(password, hashedPassword);
    } catch (error) {
        throw new Error('Password comparison failed');
    }
};

// Generate secure random token
const generateSecureToken = (length = 32) => {
    const crypto = require('crypto');
    return crypto.randomBytes(length).toString('hex');
};

// Token payload structure
const createTokenPayload = (user) => {
    return {
        id: user.id,
        email: user.email,
        role: user.role,
        firstName: user.first_name,
        lastName: user.last_name
    };
};

// Refresh token payload
const createRefreshTokenPayload = (user) => {
    return {
        id: user.id,
        email: user.email,
        tokenVersion: user.token_version || 1
    };
};

module.exports = {
    generateToken,
    generateRefreshToken,
    verifyToken,
    verifyRefreshToken,
    hashPassword,
    comparePassword,
    generateSecureToken,
    createTokenPayload,
    createRefreshTokenPayload
};
