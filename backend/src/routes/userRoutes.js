const express = require('express');
const router = express.Router();
const { User, Notification, Course, Enrollment, QuizAttempt, Submission } = require('../models');
const { asyncHandler } = require('../middleware/errorMiddleware');

router.get('/dashboard', asyncHandler(async (req, res) => {
    const [dashboard, unread] = await Promise.all([
        User.getDashboardStats(req.user.id),
        Notification.getUnreadCount(req.user.id)
    ]);
    res.json({ dashboard: { ...dashboard, unreadNotifications: unread } });
}));

// Everything the dashboard, quiz and profile pages show about the signed-in
// person, in one request. web/progress.js turns it into grades and statistics.
router.get('/overview', asyncHandler(async (req, res) => {
    const me = req.user.id;
    const student = req.user.role === 'student';

    const mine = student
        ? Course.query().whereIn('id', Enrollment.query().select('course_id')
            .where({ student_id: me }).whereIn('status', ['active', 'completed']))
        : Course.query().where('instructor_id', me);
    const courses = await mine.orderBy('created_at').withGraphFetched('[instructor(card), quizzes, assignments]')
        .modifiers({ card: (query) => query.select('id', 'first_name', 'last_name') });
    const ids = courses.map((course) => course.id);

    const work = Submission.query()
        .select('submissions.id', 'assignment_id', 'student_id', 'submitted_at', 'graded_at', 'grade')
        .orderBy('submitted_at');
    const [attempts, submissions, students] = await Promise.all([
        student ? QuizAttempt.query()
            .select('id', 'quiz_id', 'end_time', 'total_time', 'score', 'percentage')
            .where({ student_id: me, is_completed: true }).orderBy('end_time') : [],
        student ? work.where('student_id', me)
            : work.whereIn('assignment_id', courses.flatMap((course) => course.assignments.map((a) => a.id))),
        student ? 0 : Enrollment.query().whereIn('course_id', ids).where('status', 'active').resultSize()
    ]);
    // Drafts are visible to the teacher only
    if (student) courses.forEach((course) => { course.quizzes = course.quizzes.filter((quiz) => quiz.is_published); });
    res.json({ user: req.user, courses, attempts, submissions, students });
}));

router.get('/notifications', asyncHandler(async (req, res) => {
    const notifications = await Notification.query()
        .where('user_id', req.user.id)
        .orderBy('created_at', 'desc')
        .limit(50);
    res.json({ notifications });
}));

router.put('/notifications/:id/read', asyncHandler(async (req, res) => {
    const updated = await Notification.markAsRead(req.params.id, req.user.id);
    if (!updated) {
        return res.status(404).json({ error: 'Not found', message: 'Notification not found' });
    }
    res.json({ message: 'Notification marked as read' });
}));

module.exports = router;
