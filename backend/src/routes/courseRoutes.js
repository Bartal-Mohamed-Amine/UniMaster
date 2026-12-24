const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const {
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
} = require('../controllers/courseController');
const { submitAssignment, getSubmissions, gradeSubmission } = require('../controllers/submissionController');
const { 
    requireTeacher, 
    requireAdmin, 
    requireCourseEnrollment, 
    requireCourseInstructor 
} = require('../middleware/authMiddleware');

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadPath = path.join(__dirname, '../../uploads');
        // Create uploads directory if it doesn't exist
        if (!require('fs').existsSync(uploadPath)) {
            require('fs').mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

// Files are served by their extension, so the extension is what counts. Nothing
// here can run as a page on this site.
const ALLOWED = 'jpg jpeg png gif pdf txt doc docx ppt pptx xls xlsx csv mp4 mov avi mp3 wav zip'.split(' ');
const fileFilter = (req, file, cb) => {
    if (ALLOWED.includes(path.extname(file.originalname).slice(1).toLowerCase())) return cb(null, true);
    const error = new Error(`This file type is not allowed. Use one of: ${ALLOWED.join(', ')}`);
    error.code = 'FILE_TYPE';
    return cb(error);
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 // 10MB default
    },
    fileFilter: fileFilter
});

// Course routes
router.get('/', getCourses);
router.get('/my-courses', getMyCourses);
router.get('/:id', getCourse);
router.get('/:id/stats', getCourseStats);

// Course creation (teachers and admins only)
router.post('/', requireTeacher, courseValidation, createCourse);
router.put('/:id', requireCourseInstructor, courseValidation, updateCourse);
router.delete('/:id', requireAdmin, deleteCourse);

// Enrollment routes
router.post('/:id/enroll', enrollInCourse);

// Course materials routes
router.get('/:courseId/materials', requireCourseEnrollment, getCourseMaterials);
router.post('/:courseId/materials', 
    requireCourseInstructor, 
    upload.single('file'), 
    uploadCourseMaterial
);

// Assignment routes
router.get('/:courseId/assignments', requireCourseEnrollment, getCourseAssignments);
router.post('/:courseId/assignments', requireCourseInstructor, createAssignment);

// Handing in and grading work
const submissions = '/:courseId/assignments/:assignmentId/submissions';
router.get(submissions, requireCourseEnrollment, getSubmissions);
router.post(submissions, requireCourseEnrollment, submitAssignment);
router.put(`${submissions}/:submissionId/grade`, requireCourseInstructor, gradeSubmission);

module.exports = router;