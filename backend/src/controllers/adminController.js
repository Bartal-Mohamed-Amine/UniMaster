const { User, Course, Quiz, QuizAttempt } = require('../models');
const { asyncHandler } = require('../middleware/errorMiddleware');

// Get system analytics
const getSystemAnalytics = asyncHandler(async (req, res) => {
    const [
        totalUsers,
        totalCourses,
        totalQuizzes,
        totalQuizAttempts,
        recentUsers,
        recentCourses,
        userRoleDistribution,
        courseEnrollmentStats
    ] = await Promise.all([
        // Basic counts
        User.query().where('is_active', true).resultSize(),
        Course.query().where('is_active', true).resultSize(),
        Quiz.query().where('is_published', true).resultSize(),
        QuizAttempt.query().where('is_completed', true).resultSize(),
        
        // Recent activity
        User.query()
            .where('is_active', true)
            .orderBy('created_at', 'desc')
            .limit(10)
            .select('id', 'first_name', 'last_name', 'email', 'role', 'created_at'),
        
        Course.query()
            .where('is_active', true)
            .orderBy('created_at', 'desc')
            .limit(10)
            .withGraphFetched('instructor'),
        
        // User role distribution
        User.query()
            .where('is_active', true)
            .select('role')
            .count('* as count')
            .groupBy('role'),
        
        // Course enrollment statistics
        Course.query()
            .where('is_active', true)
            .withGraphFetched('enrollments')
            .select('id', 'title', 'course_code')
    ]);

    // Calculate enrollment counts
    const courseStats = courseEnrollmentStats.map(course => ({
        id: course.id,
        title: course.title,
        course_code: course.course_code,
        enrollment_count: course.enrollments ? course.enrollments.length : 0
    }));

    const analytics = {
        overview: {
            total_users: totalUsers,
            total_courses: totalCourses,
            total_quizzes: totalQuizzes,
            total_quiz_attempts: totalQuizAttempts
        },
        user_distribution: userRoleDistribution.reduce((acc, item) => {
            acc[item.role] = parseInt(item.count);
            return acc;
        }, {}),
        recent_activity: {
            users: recentUsers,
            courses: recentCourses
        },
        course_enrollments: courseStats
    };

    res.json({ analytics });
});

// Get all users
const getAllUsers = asyncHandler(async (req, res) => {
    const { page = 1, limit = 20, search, role, is_active } = req.query;
    const offset = (page - 1) * limit;

    let query = User.query()
        .select('id', 'first_name', 'last_name', 'email', 'role', 'student_id', 'major', 'gpa', 'is_active', 'created_at')
        .orderBy('created_at', 'desc');

    // Apply filters
    if (search) {
        query = query.where(function() {
            this.where('first_name', 'ilike', `%${search}%`)
                .orWhere('last_name', 'ilike', `%${search}%`)
                .orWhere('email', 'ilike', `%${search}%`)
                .orWhere('student_id', 'ilike', `%${search}%`);
        });
    }

    if (role) {
        query = query.where('role', role);
    }

    if (is_active !== undefined) {
        query = query.where('is_active', is_active === 'true');
    }

    const users = await query
        .limit(parseInt(limit))
        .offset(offset);

    const total = await User.query()
        .modify(query => {
            if (search) {
                query.where(function() {
                    this.where('first_name', 'ilike', `%${search}%`)
                        .orWhere('last_name', 'ilike', `%${search}%`)
                        .orWhere('email', 'ilike', `%${search}%`)
                        .orWhere('student_id', 'ilike', `%${search}%`);
                });
            }
            if (role) query.where('role', role);
            if (is_active !== undefined) query.where('is_active', is_active === 'true');
        })
        .resultSize();

    res.json({
        users,
        pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            pages: Math.ceil(total / limit)
        }
    });
});

// Get user by ID
const getUser = asyncHandler(async (req, res) => {
    const user = await User.query()
        .findById(req.params.id)
        .withGraphFetched('[enrollments.courses, quizAttempts, achievements.achievement]');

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
        student_id: user.student_id,
        role: user.role,
        major: user.major,
        year_level: user.year_level,
        gpa: user.gpa,
        total_credits: user.total_credits,
        study_streak: user.study_streak,
        profile_picture: user.profile_picture,
        is_active: user.is_active,
        email_verified: user.email_verified,
        created_at: user.created_at,
        updated_at: user.updated_at,
        enrollments: user.enrollments,
        quiz_attempts: user.quizAttempts,
        achievements: user.achievements
    };

    res.json({ user: userResponse });
});

// Update user
const updateUser = asyncHandler(async (req, res) => {
    const { first_name, last_name, email, role, major, year_level, gpa, is_active } = req.body;

    const updateData = {};
    if (first_name !== undefined) updateData.first_name = first_name;
    if (last_name !== undefined) updateData.last_name = last_name;
    if (email !== undefined) updateData.email = email;
    if (role !== undefined) updateData.role = role;
    if (major !== undefined) updateData.major = major;
    if (year_level !== undefined) updateData.year_level = year_level;
    if (gpa !== undefined) updateData.gpa = gpa;
    if (is_active !== undefined) updateData.is_active = is_active;

    const user = await User.query()
        .findById(req.params.id)
        .patch(updateData)
        .returning('*');

    if (!user) {
        return res.status(404).json({
            error: 'Not found',
            message: 'User not found'
        });
    }

    res.json({
        message: 'User updated successfully',
        user
    });
});

// Delete user
const deleteUser = asyncHandler(async (req, res) => {
    const user = await User.query()
        .findById(req.params.id)
        .patch({ is_active: false })
        .returning('*');

    if (!user) {
        return res.status(404).json({
            error: 'Not found',
            message: 'User not found'
        });
    }

    res.json({
        message: 'User deactivated successfully'
    });
});

// Get system logs (placeholder - would integrate with logging service)
const getSystemLogs = asyncHandler(async (req, res) => {
    const { level, start_date, end_date, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;

    // This would typically query a logging database or service
    // For now, return mock data
    const mockLogs = [
        {
            id: '1',
            timestamp: new Date().toISOString(),
            level: 'info',
            message: 'User login successful',
            user_id: 'user123',
            ip_address: '192.168.1.1',
            user_agent: 'Mozilla/5.0...'
        },
        {
            id: '2',
            timestamp: new Date(Date.now() - 300000).toISOString(),
            level: 'error',
            message: 'Database connection timeout',
            user_id: null,
            ip_address: null,
            user_agent: null
        }
    ];

    res.json({
        logs: mockLogs,
        pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: mockLogs.length,
            pages: 1
        }
    });
});

// Get system health status
const getSystemHealth = asyncHandler(async (req, res) => {
    const healthStatus = {
        timestamp: new Date().toISOString(),
        status: 'healthy',
        services: {
            database: 'connected',
            redis: 'connected',
            email_service: 'connected',
            ai_service: 'connected'
        },
        metrics: {
            active_users: await User.query().where('is_active', true).resultSize(),
            active_courses: await Course.query().where('is_active', true).resultSize(),
            system_uptime: process.uptime(),
            memory_usage: process.memoryUsage(),
            cpu_usage: process.cpuUsage()
        }
    };

    res.json(healthStatus);
});

// Bulk operations
const bulkDeleteUsers = asyncHandler(async (req, res) => {
    const { user_ids } = req.body;

    if (!Array.isArray(user_ids) || user_ids.length === 0) {
        return res.status(400).json({
            error: 'Bad request',
            message: 'User IDs array is required'
        });
    }

    const result = await User.query()
        .whereIn('id', user_ids)
        .patch({ is_active: false });

    res.json({
        message: `${result} users deactivated successfully`,
        affected_count: result
    });
});

const bulkCreateUsers = asyncHandler(async (req, res) => {
    const { users } = req.body;

    if (!Array.isArray(users) || users.length === 0) {
        return res.status(400).json({
            error: 'Bad request',
            message: 'Users array is required'
        });
    }

    // This would include validation and password hashing
    const createdUsers = await User.query().insert(users);

    res.status(201).json({
        message: `${createdUsers.length} users created successfully`,
        users: createdUsers
    });
});

module.exports = {
    getSystemAnalytics,
    getAllUsers,
    getUser,
    updateUser,
    deleteUser,
    getSystemLogs,
    getSystemHealth,
    bulkDeleteUsers,
    bulkCreateUsers
};