const { Quiz, Question, QuizAttempt, User } = require('../models');
const { asyncHandler } = require('../middleware/errorMiddleware');
const { body, validationResult } = require('express-validator');

// Validation rules
const quizValidation = [
    body('course_id').isUUID().withMessage('Valid course ID is required'),
    body('title').trim().isLength({ min: 1, max: 255 }).withMessage('Quiz title is required'),
    body('total_questions').isInt({ min: 1 }).withMessage('Total questions must be a positive integer'),
    body('total_marks').isInt({ min: 1 }).withMessage('Total marks must be a positive integer'),
    body('time_limit').optional().isInt({ min: 1, max: 480 }).withMessage('Time limit must be between 1 and 480 minutes'),
    body('quiz_type').isIn(['practice', 'graded', 'timed']).withMessage('Invalid quiz type'),
    body('difficulty_level').optional().isIn(['easy', 'medium', 'hard']).withMessage('Invalid difficulty level')
];

const questionValidation = [
    body('question_type').isIn(['multiple_choice', 'true_false', 'short_answer', 'essay', 'matching', 'fill_blank']),
    body('question_text').trim().isLength({ min: 1 }).withMessage('Question text is required'),
    body('correct_answer').trim().isLength({ min: 1 }).withMessage('Correct answer is required'),
    body('marks').optional().isInt({ min: 1 }).withMessage('Marks must be a positive integer')
];

// Only these fields may be set by a client. course_id is absent on purpose:
// a quiz cannot be moved to another course after it is created.
const pick = (body, fields) => Object.fromEntries(
    fields.filter((field) => body[field] !== undefined).map((field) => [field, body[field]])
);
const QUIZ_FIELDS = [
    'title', 'description', 'instructions', 'time_limit', 'total_questions', 'total_marks', 'passing_marks',
    'difficulty_level', 'quiz_type', 'is_published', 'scheduled_date', 'due_date'
];
const QUESTION_FIELDS = [
    'question_type', 'question_text', 'options', 'correct_answer', 'explanation', 'marks', 'difficulty', 'order_index'
];
const pickQuizFields = (body) => pick(body, QUIZ_FIELDS);

// Get available quizzes
const getAvailableQuizzes = asyncHandler(async (req, res) => {
    const { courseId } = req.query;
    const quizzes = await Quiz.getAvailableQuizzes(req.user.id, courseId);
    
    res.json({ quizzes });
});

// Get quiz by ID
const getQuiz = asyncHandler(async (req, res) => {
    const quiz = await Quiz.query()
        .findById(req.params.id)
        .withGraphFetched('[course, questions]');

    if (!quiz) {
        return res.status(404).json({
            error: 'Not found',
            message: 'Quiz not found'
        });
    }

    // Check if user can access this quiz
    const { canAttempt, reason } = await Quiz.canUserAttempt(quiz.id, req.user.id);
    
    // Remove correct answers if user hasn't attempted yet
    if (!await Quiz.hasUserAttempted(quiz.id, req.user.id)) {
        quiz.questions = quiz.questions.map(q => {
            const { correct_answer, explanation, ...questionWithoutAnswer } = q.toJSON();
            return questionWithoutAnswer;
        });
    }

    res.json({
        quiz,
        canAttempt,
        reason: reason || null
    });
});

// Create quiz
const createQuiz = asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors.array()
        });
    }

    const quiz = await Quiz.query().insert({
        ...pickQuizFields(req.body),
        course_id: req.body.course_id,
        created_by: req.user.id
    });

    res.status(201).json({
        message: 'Quiz created successfully',
        quiz
    });
});

// Update quiz
const updateQuiz = asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors.array()
        });
    }

    const quiz = await Quiz.query()
        .patchAndFetchById(req.params.id, pickQuizFields(req.body));

    if (!quiz) {
        return res.status(404).json({
            error: 'Not found',
            message: 'Quiz not found'
        });
    }

    res.json({
        message: 'Quiz updated successfully',
        quiz
    });
});

// Delete quiz
const deleteQuiz = asyncHandler(async (req, res) => {
    await Quiz.query().deleteById(req.params.id);
    
    res.json({
        message: 'Quiz deleted successfully'
    });
});

// Start quiz attempt
const startQuizAttempt = asyncHandler(async (req, res) => {
    const { quizId } = req.params;
    
    // Check if quiz exists and is available
    const quiz = await Quiz.query().findById(quizId);
    if (!quiz || !quiz.isAvailable) {
        return res.status(404).json({
            error: 'Not found',
            message: 'Quiz not found or not available'
        });
    }

    // Check if user can attempt
    const { canAttempt, reason } = await Quiz.canUserAttempt(quizId, req.user.id);
    if (!canAttempt) {
        return res.status(403).json({
            error: 'Access denied',
            message: reason || 'You cannot attempt this quiz'
        });
    }

    // Check for existing incomplete attempt
    const existingAttempt = await QuizAttempt.query()
        .where('student_id', req.user.id)
        .where('quiz_id', quizId)
        .where('is_completed', false)
        .first();

    if (existingAttempt) {
        return res.json({
            message: 'Resuming existing attempt',
            attempt_id: existingAttempt.id,
            start_time: existingAttempt.start_time,
            time_limit: quiz.time_limit
        });
    }

    // Create new attempt
    const attempt = await QuizAttempt.startQuizAttempt(
        req.user.id,
        quizId,
        req.ip,
        req.get('User-Agent')
    );

    res.status(201).json({
        message: 'Quiz attempt started',
        attempt_id: attempt.id,
        start_time: attempt.start_time,
        time_limit: quiz.time_limit
    });
});

// Submit quiz answers
const submitQuizAnswers = asyncHandler(async (req, res) => {
    const { attemptId } = req.params;
    const { answers } = req.body;

    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
        return res.status(400).json({
            error: 'Bad request',
            message: 'answers must be an object of question id to answer'
        });
    }

    // Get the attempt
    const attempt = await QuizAttempt.query().findById(attemptId);
    if (!attempt || attempt.student_id !== req.user.id) {
        return res.status(404).json({
            error: 'Not found',
            message: 'Quiz attempt not found'
        });
    }

    if (attempt.is_completed) {
        return res.status(400).json({
            error: 'Bad request',
            message: 'Quiz already completed'
        });
    }

    // Get quiz questions
    const quiz = await Quiz.query()
        .findById(attempt.quiz_id)
        .withGraphFetched('questions');

    // The server keeps the clock. A short grace period covers slow connections.
    const GRACE_SECONDS = 15;
    const elapsed = (Date.now() - new Date(attempt.start_time)) / 1000;
    const late = quiz.time_limit !== null && elapsed > quiz.time_limit * 60 + GRACE_SECONDS;

    // Calculate score
    let totalScore = 0;
    let totalMarks = 0;
    const results = [];

    for (const question of quiz.questions) {
        const userAnswer = answers[question.id];
        const isCorrect = !late && question.validateAnswer(userAnswer);
        
        totalMarks += question.marks;
        
        if (isCorrect) {
            totalScore += question.marks;
        }

        results.push({
            question_id: question.id,
            user_answer: userAnswer,
            correct_answer: question.correct_answer,
            explanation: question.explanation,
            is_correct: isCorrect,
            marks: question.marks
        });
    }

    const percentage = totalMarks > 0 ? (totalScore / totalMarks) * 100 : 0;

    // Must run first: it looks at the previous completed attempt
    await User.updateStudyStreak(req.user.id);

    // Complete the attempt
    const completedAttempt = await QuizAttempt.completeAttempt(
        attempt,
        answers,
        totalScore,
        percentage
    );

    res.json({
        message: late ? 'Time was up: no answers were counted' : 'Quiz submitted successfully',
        late,
        results: {
            score: totalScore,
            total_marks: totalMarks,
            percentage: Math.round(percentage * 100) / 100,
            questions: results
        },
        attempt_id: completedAttempt.id
    });
});

// Get quiz results
const getQuizResults = asyncHandler(async (req, res) => {
    const { attemptId } = req.params;
    
    const attempt = await QuizAttempt.query()
        .findById(attemptId)
        .where('student_id', req.user.id)
        .withGraphFetched('quiz.[course, questions]');

    if (!attempt) {
        return res.status(404).json({
            error: 'Not found',
            message: 'Quiz attempt not found'
        });
    }

    res.json({
        attempt,
        results: {
            score: attempt.score,
            total_marks: attempt.quiz.total_marks,
            percentage: attempt.percentage,
            time_taken: attempt.formattedDuration
        }
    });
});

// Get quiz statistics
const getQuizStats = asyncHandler(async (req, res) => {
    const stats = await Quiz.getQuizStats(req.params.id);
    
    if (!stats) {
        return res.status(404).json({
            error: 'Not found',
            message: 'Quiz not found'
        });
    }

    res.json({ stats });
});

// Get user quiz history
const getQuizHistory = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;
    
    const history = await QuizAttempt.getUserQuizHistory(req.user.id, limit, offset);
    
    res.json({
        history,
        pagination: {
            page: parseInt(page),
            limit: parseInt(limit)
        }
    });
});

// Get quiz leaderboard
const getQuizLeaderboard = asyncHandler(async (req, res) => {
    const { limit = 10 } = req.query;
    const leaderboard = await QuizAttempt.getQuizLeaderboard(req.params.id, limit);
    
    res.json({ leaderboard });
});

// Add question to quiz
const addQuestion = asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors.array()
        });
    }

    const question = await Question.query().insert({
        ...pick(req.body, QUESTION_FIELDS),
        quiz_id: req.params.quizId
    });

    res.status(201).json({
        message: 'Question added successfully',
        question
    });
});

module.exports = {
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
};