const { verifyToken } = require('../config/auth');
const { User } = require('../models');

// Authenticate user based on JWT token
const authenticate = async (req, res, next) => {
    try {
        const token = req.header('Authorization')?.replace('Bearer ', '');
        
        if (!token) {
            return res.status(401).json({
                error: 'Access denied',
                message: 'No token provided'
            });
        }

        const decoded = verifyToken(token);
        const user = await User.query().findById(decoded.id);

        if (!user || !user.is_active) {
            return res.status(401).json({
                error: 'Access denied',
                message: 'Invalid or expired token'
            });
        }

        req.user = user;
        req.tokenPayload = decoded;
        next();
    } catch (error) {
        return res.status(401).json({
            error: 'Access denied',
            message: error.message
        });
    }
};

// Require specific roles
const requireRole = (roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                error: 'Access denied',
                message: 'Authentication required'
            });
        }

        const userRole = req.user.role;
        const authorizedRoles = Array.isArray(roles) ? roles : [roles];

        if (!authorizedRoles.includes(userRole)) {
            return res.status(403).json({
                error: 'Access denied',
                message: `Insufficient permissions. Required role: ${roles}`
            });
        }

        next();
    };
};

// Require admin role
const requireAdmin = requireRole('admin');

// Require teacher or admin role
const requireTeacher = requireRole(['teacher', 'admin']);

// Require student role
const requireStudent = requireRole('student');

// Optional authentication - doesn't require token but loads user if provided
const optionalAuth = async (req, res, next) => {
    try {
        const token = req.header('Authorization')?.replace('Bearer ', '');
        
        if (token) {
            const decoded = verifyToken(token);
            const user = await User.query().findById(decoded.id);
            
            if (user && user.is_active) {
                req.user = user;
                req.tokenPayload = decoded;
            }
        }
        
        next();
    } catch (error) {
        // If token is invalid, just continue without user
        next();
    }
};

// Check if user owns resource or is admin
const ownerOrAdmin = (userIdField = 'user_id') => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                error: 'Access denied',
                message: 'Authentication required'
            });
        }

        const resourceUserId = req.params[userIdField] || req.body[userIdField];
        const currentUserId = req.user.id;
        const isAdmin = req.user.role === 'admin';

        if (resourceUserId !== currentUserId && !isAdmin) {
            return res.status(403).json({
                error: 'Access denied',
                message: 'You can only access your own resources'
            });
        }

        next();
    };
};

// Check if user is enrolled in course
const requireCourseEnrollment = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                error: 'Access denied',
                message: 'Authentication required'
            });
        }

        const courseId = req.params.courseId || req.body.course_id;
        
        if (!courseId) {
            return res.status(400).json({
                error: 'Bad request',
                message: 'Course ID is required'
            });
        }

        const { Enrollment } = require('../models');
        const enrollment = await Enrollment.query()
            .findOne({
                student_id: req.user.id,
                course_id: courseId,
                status: 'active'
            });

        if (!enrollment && req.user.role !== 'admin') {
            return res.status(403).json({
                error: 'Access denied',
                message: 'You must be enrolled in this course'
            });
        }

        req.enrollment = enrollment;
        next();
    } catch (error) {
        return res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
};

// Check if user is course instructor or admin
const requireCourseInstructor = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                error: 'Access denied',
                message: 'Authentication required'
            });
        }

        const courseId = req.params.courseId || req.body.course_id;
        
        if (!courseId) {
            return res.status(400).json({
                error: 'Bad request',
                message: 'Course ID is required'
            });
        }

        const { Course } = require('../models');
        const course = await Course.query().findById(courseId);

        if (!course) {
            return res.status(404).json({
                error: 'Not found',
                message: 'Course not found'
            });
        }

        const isInstructor = course.instructor_id === req.user.id;
        const isAdmin = req.user.role === 'admin';

        if (!isInstructor && !isAdmin) {
            return res.status(403).json({
                error: 'Access denied',
                message: 'You must be the course instructor or admin'
            });
        }

        req.course = course;
        next();
    } catch (error) {
        return res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
};

module.exports = {
    authenticate,
    requireRole,
    requireAdmin,
    requireTeacher,
    requireStudent,
    optionalAuth,
    ownerOrAdmin,
    requireCourseEnrollment,
    requireCourseInstructor
};