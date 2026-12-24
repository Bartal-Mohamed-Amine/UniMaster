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

// Find the course a request is about from its URL. A course_id in the body is
// used only when creating something, otherwise a teacher could name their own
// course to edit someone else's quiz.
const resolveCourseId = async (req) => {
    if (req.params.courseId) return req.params.courseId;
    const quizId = req.params.quizId || (req.baseUrl.endsWith('/quizzes') && req.params.id);
    if (quizId) {
        const { Quiz } = require('../models');
        const quiz = await Quiz.query().findById(quizId);
        return quiz ? quiz.course_id : null;
    }
    return req.params.id || req.body.course_id;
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

        const courseId = await resolveCourseId(req);
        
        if (!courseId) {
            return res.status(404).json({
                error: 'Not found',
                message: 'Course or quiz not found'
            });
        }

        const { Enrollment } = require('../models');
        const enrollment = await Enrollment.query()
            .findOne({
                student_id: req.user.id,
                course_id: courseId,
                status: 'active'
            });

        const { Course } = require('../models');
        const teaches = !enrollment && req.user.role === 'teacher' &&
            await Course.query().findOne({ id: courseId, instructor_id: req.user.id });

        if (!enrollment && !teaches && req.user.role !== 'admin') {
            return res.status(403).json({
                error: 'Access denied',
                message: 'You must be enrolled in this course'
            });
        }

        req.enrollment = enrollment;
        next();
    } catch (error) {
        return next(error);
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

        const courseId = await resolveCourseId(req);
        
        if (!courseId) {
            return res.status(404).json({
                error: 'Not found',
                message: 'Course or quiz not found'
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
        return next(error);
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