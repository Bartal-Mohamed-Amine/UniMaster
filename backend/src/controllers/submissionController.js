const { Assignment, Submission } = require('../models');
const { asyncHandler } = require('../middleware/errorMiddleware');

// The course in the URL has already been checked, so the assignment must belong to it
const findAssignment = (req) => Assignment.query()
    .findOne({ id: req.params.assignmentId, course_id: req.params.courseId });

const notFound = (res, what) => res.status(404).json({ error: 'Not found', message: `${what} not found` });

const submitAssignment = asyncHandler(async (req, res) => {
    if (!req.enrollment) {
        return res.status(403).json({ error: 'Access denied', message: 'Only enrolled students can hand in work' });
    }
    const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
    if (!content) {
        return res.status(400).json({ error: 'Bad request', message: 'Write something before handing in' });
    }

    const assignment = await findAssignment(req);
    if (!assignment) return notFound(res, 'Assignment');

    const late = new Date() > new Date(assignment.due_date);
    if (late && !assignment.allow_late_submission) {
        return res.status(403).json({ error: 'Access denied', message: 'The deadline has passed' });
    }

    const owner = { assignment_id: assignment.id, student_id: req.user.id };
    const previous = await Submission.query().findOne(owner);
    if (previous && previous.grade !== null) {
        return res.status(409).json({ error: 'Conflict', message: 'This work has already been graded' });
    }

    const work = { content, is_late: late, submitted_at: new Date().toISOString() };
    const submission = previous
        ? await previous.$query().patchAndFetch(work)
        : await Submission.query().insertAndFetch({ ...owner, ...work });
    res.status(previous ? 200 : 201).json({ message: 'Work handed in', submission });
});

// Teachers see everyone's work, students only their own
const getSubmissions = asyncHandler(async (req, res) => {
    const assignment = await findAssignment(req);
    if (!assignment) return notFound(res, 'Assignment');

    const query = Submission.query()
        .where('assignment_id', assignment.id)
        .withGraphFetched('student')
        .modifyGraph('student', (builder) => builder.select('id', 'first_name', 'last_name'))
        .orderBy('submitted_at');
    if (req.enrollment) query.where('student_id', req.user.id);
    res.json({ submissions: await query });
});

const gradeSubmission = asyncHandler(async (req, res) => {
    const assignment = await findAssignment(req);
    if (!assignment) return notFound(res, 'Assignment');

    const { grade, feedback = null } = req.body;
    if (!Number.isInteger(grade) || grade < 0 || grade > assignment.total_marks) {
        return res.status(400).json({
            error: 'Bad request',
            message: `The grade must be a whole number from 0 to ${assignment.total_marks}`
        });
    }

    const submission = await Submission.query().findOne({ id: req.params.submissionId, assignment_id: assignment.id });
    if (!submission) return notFound(res, 'Submission');

    res.json({
        message: 'Graded',
        submission: await submission.$query().patchAndFetch({
            grade, feedback, graded_by: req.user.id, graded_at: new Date().toISOString()
        })
    });
});

module.exports = { submitAssignment, getSubmissions, gradeSubmission };
