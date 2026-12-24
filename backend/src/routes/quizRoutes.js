const express = require('express');
const router = express.Router();
const {
    getAvailableQuizzes,
    getQuiz,
    createQuiz,
    updateQuiz,
    deleteQuiz,
    startQuizAttempt,
    submitQuizAnswers,
    getQuizResults,
    getQuizStats,
    getQuizHistory,
    getQuizLeaderboard,
    addQuestion,
    quizValidation,
    questionValidation
} = require('../controllers/quizController');
const { 
    requireTeacher, 
    requireCourseInstructor,
    requireCourseEnrollment 
} = require('../middleware/authMiddleware');

// Quiz routes
router.get('/available', getAvailableQuizzes);
router.get('/history', getQuizHistory);
router.get('/:id', requireCourseEnrollment, getQuiz);
router.get('/:id/stats', requireCourseInstructor, getQuizStats);
router.get('/:id/leaderboard', requireCourseEnrollment, getQuizLeaderboard);

// Quiz management (teachers only)
router.post('/', requireTeacher, requireCourseInstructor, quizValidation, createQuiz);
router.put('/:id', requireCourseInstructor, quizValidation, updateQuiz);
router.delete('/:id', requireCourseInstructor, deleteQuiz);

// Quiz attempts
router.post('/:quizId/start', requireCourseEnrollment, startQuizAttempt);
router.post('/attempts/:attemptId/submit', submitQuizAnswers);
router.get('/attempts/:attemptId/results', getQuizResults);

// Question management
router.post('/:quizId/questions', requireCourseInstructor, questionValidation, addQuestion);

module.exports = router;