const { Course, Enrollment, CourseMaterial, Assignment } = require('../models');
const { asyncHandler } = require('../middleware/errorMiddleware');
const { body, validationResult } = require('express-validator');

// Validation rules
const courseValidation = [
    body('course_code').trim().isLength({ min: 1, max: 20 }).withMessage('Course code is required'),
    body('title').trim().isLength({ min: 1, max: 255 }).withMessage('Course title is required'),
    body('credits').isInt({ min: 1, max: 10 }).withMessage('Credits must be between 1 and 10'),
    body('semester').isIn(['Fall', 'Spring', 'Summer']).withMessage('Invalid semester'),
    body('year').isInt({ min: 2020, max: 2050 }).withMessage('Invalid year'),
    body('department').optional().trim().isLength({ max: 100 }),
    body('difficulty_level').optional().isIn(['beginner', 'intermediate', 'advanced'])
];

// Only these fields may be set by a client
const COURSE_FIELDS = [
    'course_code', 'title', 'description', 'credits', 'semester', 'year', 'department', 'difficulty_level'
];
const pickCourseFields = (body) => Object.fromEntries(
    COURSE_FIELDS.filter((field) => body[field] !== undefined).map((field) => [field, body[field]])
);

// Get all courses
const getCourses = asyncHandler(async (req, res) => {
    const { search, semester, year, department, difficulty_level, page = 1, limit = 20 } = req.query;
    
    let query = Course.query()
        .where('is_active', true)
        .withGraphFetched('instructor');

    // Apply filters
    if (search) {
        query = query.where(function() {
            this.where('title', 'ilike', `%${search}%`)
                .orWhere('course_code', 'ilike', `%${search}%`)
                .orWhere('description', 'ilike', `%${search}%`);
        });
    }

    if (semester) query = query.where('semester', semester);
    if (year) query = query.where('year', parseInt(year));
    if (department) query = query.where('department', department);
    if (difficulty_level) query = query.where('difficulty_level', difficulty_level);

    // Pagination
    const offset = (page - 1) * limit;
    const total = await query.clone().resultSize();
    const courses = await query
        .orderBy('created_at', 'desc')
        .limit(parseInt(limit))
        .offset(offset);

    res.json({
        courses,
        pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            pages: Math.ceil(total / limit)
        }
    });
});

// Get user's courses
const getMyCourses = asyncHandler(async (req, res) => {
    const courses = await Course.getUserCourses(req.user.id, req.user.role);
    
    res.json({
        courses,
        total: courses.length
    });
});

// Get course by ID
const getCourse = asyncHandler(async (req, res) => {
    const course = await Course.query()
        .findById(req.params.id)
        .withGraphFetched('[instructor, quizzes, materials, assignments]');

    if (!course) {
        return res.status(404).json({
            error: 'Not found',
            message: 'Course not found'
        });
    }

    // Drafts are visible to the teacher only
    const teaches = req.user.role === 'admin' || course.instructor_id === req.user.id;
    if (!teaches) course.quizzes = course.quizzes.filter((quiz) => quiz.is_published);

    const enrollment = await Enrollment.query()
        .findOne({ student_id: req.user.id, course_id: course.id, status: 'active' });
    res.json({ course, teaches, enrolled: Boolean(enrollment) });
});

// Create new course
const createCourse = asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors.array()
        });
    }

    const courseData = {
        ...pickCourseFields(req.body),
        instructor_id: req.user.role === 'teacher' ? req.user.id : req.body.instructor_id
    };

    const course = await Course.query().insert(courseData);

    res.status(201).json({
        message: 'Course created successfully',
        course
    });
});

// Update course
const updateCourse = asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors.array()
        });
    }

    const course = await Course.query()
        .patchAndFetchById(req.params.id, pickCourseFields(req.body));

    if (!course) {
        return res.status(404).json({
            error: 'Not found',
            message: 'Course not found'
        });
    }

    res.json({
        message: 'Course updated successfully',
        course
    });
});

// Delete course
const deleteCourse = asyncHandler(async (req, res) => {
    const course = await Course.query()
        .patchAndFetchById(req.params.id, { is_active: false });

    if (!course) {
        return res.status(404).json({
            error: 'Not found',
            message: 'Course not found'
        });
    }

    res.json({
        message: 'Course deleted successfully'
    });
});

// Enroll in course
const enrollInCourse = asyncHandler(async (req, res) => {
    const courseId = req.params.id;

    // Check if course exists and is active
    const course = await Course.query().findById(courseId);
    if (!course || !course.is_active) {
        return res.status(404).json({
            error: 'Not found',
            message: 'Course not found or inactive'
        });
    }

    // Enroll student
    const enrollment = await Enrollment.enrollStudent(req.user.id, courseId);

    res.json({
        message: 'Enrolled successfully',
        enrollment
    });
});

// Get course materials
const getCourseMaterials = asyncHandler(async (req, res) => {
    const materials = await CourseMaterial.query()
        .where('course_id', req.params.courseId)
        .withGraphFetched('uploadedBy')
        .orderBy('created_at', 'desc');

    res.json({ materials });
});

// Upload course material
const uploadCourseMaterial = asyncHandler(async (req, res) => {
    if (!req.file) {
        return res.status(400).json({
            error: 'Bad request',
            message: 'No file uploaded'
        });
    }

    const { title, description, category } = req.body;
    
    const material = await CourseMaterial.query().insert({
        course_id: req.params.courseId,
        uploaded_by: req.user.id,
        title: title || req.file.originalname,
        description,
        file_type: req.file.mimetype,
        file_url: `/uploads/${req.file.filename}`,
        file_size: req.file.size,
        category: category || 'general'
    });

    res.status(201).json({
        message: 'Material uploaded successfully',
        material
    });
});

// Get course assignments
const getCourseAssignments = asyncHandler(async (req, res) => {
    const assignments = await Assignment.query()
        .where('course_id', req.params.courseId)
        .orderBy('due_date', 'asc');

    res.json({ assignments });
});

// Create assignment
const createAssignment = asyncHandler(async (req, res) => {
    const { title, description, instructions, total_marks, due_date, allow_late_submission } = req.body;

    const assignment = await Assignment.query().insert({
        course_id: req.params.courseId,
        title,
        description,
        instructions,
        total_marks: total_marks || 100,
        due_date,
        allow_late_submission: allow_late_submission || false,
        created_by: req.user.id
    });

    res.status(201).json({
        message: 'Assignment created successfully',
        assignment
    });
});

// Get course statistics
const getCourseStats = asyncHandler(async (req, res) => {
    const stats = await Course.getCourseStats(req.params.id);
    
    if (!stats) {
        return res.status(404).json({
            error: 'Not found',
            message: 'Course not found'
        });
    }

    res.json({ stats });
});

module.exports = {
    getCourses,
    getMyCourses,
    getCourse,
    createCourse,
    updateCourse,
    deleteCourse,
    enrollInCourse,
    getCourseMaterials,
    uploadCourseMaterial,
    getCourseAssignments,
    createAssignment,
    getCourseStats,
    courseValidation
};