const { User } = require('../models');
const { 
    generateToken, 
    generateRefreshToken, 
    verifyRefreshToken,
    hashPassword, 
    comparePassword,
    createTokenPayload,
    createRefreshTokenPayload 
} = require('../config/auth');
const { asyncHandler } = require('../middleware/errorMiddleware');
const { body, validationResult } = require('express-validator');

// Validation rules
const registerValidation = [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('first_name').trim().isLength({ min: 1 }).withMessage('First name is required'),
    body('last_name').trim().isLength({ min: 1 }).withMessage('Last name is required'),
    body('student_id').optional().trim().isLength({ min: 1 })
];

const loginValidation = [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 1 }).withMessage('Password is required')
];

// Register new user
const register = asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors.array()
        });
    }

    const { email, password, first_name, last_name, student_id } = req.body;

    // Check if user already exists
    const existingUser = await User.findByEmail(email);
    if (existingUser) {
        return res.status(400).json({
            error: 'Registration failed',
            message: 'User with this email already exists'
        });
    }

    // Check if student ID exists (if provided)
    if (student_id) {
        const existingStudent = await User.findByStudentId(student_id);
        if (existingStudent) {
            return res.status(400).json({
                error: 'Registration failed',
                message: 'Student ID already exists'
            });
        }
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create user
    const user = await User.query().insert({
        email,
        password_hash: passwordHash,
        first_name,
        last_name,
        student_id,
        role: 'student' // teachers and admins are promoted by an admin
    });

    // Generate tokens
    const tokenPayload = createTokenPayload(user);
    const refreshPayload = createRefreshTokenPayload(user);
    
    const token = generateToken(tokenPayload);
    const refreshToken = generateRefreshToken(refreshPayload);

    // Remove password hash from response
    const userResponse = {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        full_name: user.fullName,
        role: user.role,
        student_id: user.student_id,
        created_at: user.created_at
    };

    res.status(201).json({
        message: 'Registration successful',
        user: userResponse,
        token,
        refreshToken
    });
});

// Login user
const login = asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors.array()
        });
    }

    const { email, password } = req.body;

    // Find user by email
    const user = await User.findByEmail(email);
    if (!user) {
        return res.status(401).json({
            error: 'Authentication failed',
            message: 'Invalid email or password'
        });
    }

    // Check if user is active
    if (!user.is_active) {
        return res.status(401).json({
            error: 'Authentication failed',
            message: 'Account is deactivated'
        });
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.password_hash);
    if (!isPasswordValid) {
        return res.status(401).json({
            error: 'Authentication failed',
            message: 'Invalid email or password'
        });
    }

    // Generate tokens
    const tokenPayload = createTokenPayload(user);
    const refreshPayload = createRefreshTokenPayload(user);
    
    const token = generateToken(tokenPayload);
    const refreshToken = generateRefreshToken(refreshPayload);

    // Get dashboard stats
    const dashboardStats = await User.getDashboardStats(user.id);

    // Remove password hash from response
    const userResponse = {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        full_name: user.fullName,
        role: user.role,
        student_id: user.student_id,
        major: user.major,
        gpa: user.gpa,
        study_streak: user.study_streak,
        profile_picture: user.profile_picture,
        created_at: user.created_at
    };

    res.json({
        message: 'Login successful',
        user: userResponse,
        dashboard: dashboardStats,
        token,
        refreshToken
    });
});

// Refresh token
const refreshToken = asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
        return res.status(401).json({
            error: 'Token refresh failed',
            message: 'Refresh token is required'
        });
    }

    try {
        const decoded = verifyRefreshToken(refreshToken);
        const user = await User.query().findById(decoded.id);

        if (!user || !user.is_active || user.token_version !== decoded.tokenVersion) {
            return res.status(401).json({
                error: 'Token refresh failed',
                message: 'Invalid refresh token'
            });
        }

        // Generate new tokens
        const tokenPayload = createTokenPayload(user);
        const refreshPayload = createRefreshTokenPayload(user);
        
        const newToken = generateToken(tokenPayload);
        const newRefreshToken = generateRefreshToken(refreshPayload);

        res.json({
            message: 'Token refreshed successfully',
            token: newToken,
            refreshToken: newRefreshToken
        });
    } catch (error) {
        return res.status(401).json({
            error: 'Token refresh failed',
            message: 'Invalid refresh token'
        });
    }
});

// Logout user
const logout = asyncHandler(async (req, res) => {
    // In a more complex system, you might want to:
    // 1. Blacklist the token
    // 2. Clear refresh tokens from database
    // 3. Log the logout event
    
    res.json({
        message: 'Logout successful'
    });
});

// Get current user profile
const getProfile = asyncHandler(async (req, res) => {
    const user = await User.query()
        .findById(req.user.id)
        .withGraphFetched('[enrollments.course, achievements.achievement]');

    if (!user) {
        return res.status(404).json({
            error: 'Not found',
            message: 'User not found'
        });
    }

    // Remove password hash
    const userResponse = {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        full_name: user.fullName,
        role: user.role,
        student_id: user.student_id,
        major: user.major,
        year_level: user.year_level,
        gpa: user.gpa,
        total_credits: user.total_credits,
        study_streak: user.study_streak,
        profile_picture: user.profile_picture,
        is_active: user.is_active,
        email_verified: user.email_verified,
        created_at: user.created_at,
        updated_at: user.updated_at
    };

    res.json({
        user: userResponse,
        enrollments: user.enrollments,
        achievements: user.achievements
    });
});

// Update user profile
const updateProfile = asyncHandler(async (req, res) => {
    const { first_name, last_name, major, year_level, profile_picture } = req.body;

    const updateData = {};
    if (first_name !== undefined) updateData.first_name = first_name;
    if (last_name !== undefined) updateData.last_name = last_name;
    if (major !== undefined) updateData.major = major;
    if (year_level !== undefined) updateData.year_level = year_level;
    if (profile_picture !== undefined) updateData.profile_picture = profile_picture;

    const user = await User.query()
        .patchAndFetchById(req.user.id, updateData);

    if (!user) {
        return res.status(404).json({
            error: 'Not found',
            message: 'User not found'
        });
    }

    const userResponse = {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        full_name: user.fullName,
        role: user.role,
        student_id: user.student_id,
        major: user.major,
        year_level: user.year_level,
        profile_picture: user.profile_picture,
        updated_at: user.updated_at
    };

    res.json({
        message: 'Profile updated successfully',
        user: userResponse
    });
});

// Change password
const changePassword = asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
        return res.status(400).json({
            error: 'Bad request',
            message: 'Current password and new password are required'
        });
    }

    if (newPassword.length < 8) {
        return res.status(400).json({
            error: 'Bad request',
            message: 'New password must be at least 8 characters'
        });
    }

    const user = await User.query().findById(req.user.id);
    
    // Verify current password
    const isCurrentPasswordValid = await comparePassword(currentPassword, user.password_hash);
    if (!isCurrentPasswordValid) {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Current password is incorrect'
        });
    }

    // Hash new password
    const newPasswordHash = await hashPassword(newPassword);

    // Update password
    await User.query()
        .findById(req.user.id)
        .patch({
            password_hash: newPasswordHash,
            token_version: user.token_version + 1 // signs out other sessions
        });

    res.json({
        message: 'Password changed successfully'
    });
});

module.exports = {
    register,
    login,
    refreshToken,
    logout,
    getProfile,
    updateProfile,
    changePassword,
    registerValidation,
    loginValidation
};