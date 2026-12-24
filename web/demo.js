// A small stand-in for the API, used only by the public demo. It answers the
// same routes with the same shapes and stores its data in this browser.
import { ApiError } from './api.js';

const KEY = 'unimaster-demo-v1';
const id = () => Math.random().toString(36).slice(2, 10);
const days = (n) => new Date(Date.now() + n * 86400000).toISOString();

const question = (question_text, options, correct_answer) => ({
    id: id(), question_type: 'multiple_choice', question_text, options, correct_answer, marks: 1
});

function seed() {
    const course = (course_code, title, department, difficulty_level, description) => ({
        id: id(), course_code, title, department, difficulty_level, description,
        credits: 4, semester: 'Fall', year: 2026, instructor_id: 'teacher', is_active: true
    });
    const courses = [
        course('DB301', 'Databases', 'Computer Science', 'intermediate', 'Model data, write queries, and understand what the engine does with them.'),
        course('ML410', 'Machine Learning', 'Data and AI', 'advanced', 'From linear models to random forests, with honest evaluation.'),
        course('WEB210', 'Web Development', 'Computer Science', 'beginner', 'HTTP, servers and interfaces, one working page at a time.'),
        course('SEC330', 'Data Security', 'Computer Science', 'intermediate', 'How systems are attacked, and the design choices that stop it.')
    ];
    const quiz = (c, title, time_limit, quiz_type, questions) => ({
        id: id(), course_id: courses[c].id, title, time_limit, quiz_type, questions,
        total_questions: questions.length, total_marks: questions.length, is_published: true
    });
    return {
        users: [
            { id: 'student', email: 'student@demo.unimaster', password: 'demo-password', first_name: 'Demo', last_name: 'Student', role: 'student', study_streak: 2 },
            { id: 'teacher', email: 'teacher@demo.unimaster', password: 'demo-password', first_name: 'Demo', last_name: 'Teacher', role: 'teacher', study_streak: 0 }
        ],
        courses,
        enrollments: [{ student_id: 'student', course_id: courses[0].id }],
        quizzes: [
            quiz(0, 'Keys and queries', 5, 'practice', [
                question('What identifies a row uniquely?', { A: 'A primary key', B: 'A view', C: 'A trigger', D: 'A schema' }, 'A'),
                question('Which clause filters groups after GROUP BY?', { A: 'WHERE', B: 'HAVING', C: 'ORDER BY', D: 'LIMIT' }, 'B'),
                question('An index mainly makes which operation faster?', { A: 'Inserting', B: 'Deleting', C: 'Searching', D: 'Backing up' }, 'C'),
                question('Which property means a transaction happens fully or not at all?', { A: 'Isolation', B: 'Durability', C: 'Consistency', D: 'Atomicity' }, 'D')
            ]),
            quiz(1, 'Reading a model honestly', 5, 'practice', [
                question('Accuracy is misleading when classes are…', { A: 'balanced', B: 'imbalanced', C: 'numeric', D: 'encoded' }, 'B'),
                question('Scaling the whole dataset before splitting it causes…', { A: 'data leakage', B: 'underfitting', C: 'faster training', D: 'nothing' }, 'A'),
                question('Which score combines precision and recall?', { A: 'R squared', B: 'RMSE', C: 'F1', D: 'AIC' }, 'C')
            ]),
            quiz(3, 'Stopping common attacks', 3, 'graded', [
                question('What stops SQL injection most reliably?', { A: 'Longer passwords', B: 'Parameterised queries', C: 'HTTPS', D: 'A firewall' }, 'B'),
                question('Passwords should be stored…', { A: 'encrypted', B: 'in plain text', C: 'hashed with a slow algorithm', D: 'in base64' }, 'C')
            ])
        ],
        assignments: [{ id: id(), course_id: courses[0].id, title: 'Design a library schema', description: 'Members, books and loans. Explain each key you choose.', total_marks: 20, due_date: days(9), allow_late_submission: false }],
        submissions: [],
        attempts: []
    };
}

let db;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch { /* start fresh */ }
db = db || seed();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* memory only */ } };

const fail = (message, status = 400) => { throw new ApiError(message, status); };
const publicUser = ({ password, ...user }) => user;
const person = (userId) => publicUser(db.users.find((u) => u.id === userId));
const withTeacher = (course) => ({ ...course, instructor: person(course.instructor_id) });
const find = (list, itemId, what) => list.find((x) => x.id === itemId) || fail(`${what} not found`, 404);
const without = (quiz) => { const { questions, ...rest } = quiz; return rest; };

const routes = [
    ['POST', '/auth/login', ({ body }) => {
        const user = db.users.find((u) => u.email === body.email?.toLowerCase() && u.password === body.password);
        return user ? { user: publicUser(user), token: user.id } : fail('Invalid email or password', 401);
    }],
    ['POST', '/auth/register', ({ body }) => {
        if ((body.password || '').length < 8) fail('Password must be at least 8 characters');
        if (db.users.some((u) => u.email === body.email.toLowerCase())) fail('User with this email already exists');
        const user = { ...body, email: body.email.toLowerCase(), id: id(), role: 'student', study_streak: 0 };
        db.users.push(user);
        return { user: publicUser(user), token: user.id };
    }],
    ['GET', '/auth/profile', ({ me }) => ({ user: publicUser(me) })],
    ['GET', '/users/dashboard', ({ me }) => {
        const mine = db.attempts.filter((a) => a.student_id === me.id && a.is_completed);
        return { dashboard: {
            totalCourses: db.enrollments.filter((e) => e.student_id === me.id).length,
            totalQuizzes: mine.length,
            averageScore: mine.reduce((sum, a) => sum + a.percentage, 0) / (mine.length || 1),
            studyStreak: me.study_streak
        } };
    }],
    ['GET', '/courses', ({ query }) => {
        const words = (query.get('search') || '').toLowerCase();
        const courses = db.courses.filter((c) => `${c.title} ${c.course_code} ${c.description}`.toLowerCase().includes(words)).map(withTeacher);
        return { courses };
    }],
    ['GET', '/courses/my-courses', ({ me }) => ({
        courses: db.courses.filter((c) => (me.role === 'teacher' ? c.instructor_id === me.id
            : db.enrollments.some((e) => e.student_id === me.id && e.course_id === c.id))).map(withTeacher)
    })],
    ['POST', '/courses', ({ me, body }) => {
        const course = { ...body, id: id(), instructor_id: me.id, is_active: true };
        db.courses.unshift(course);
        return { course };
    }],
    ['GET', '/courses/:id', ({ me, p }) => {
        const course = find(db.courses, p.id, 'Course');
        const teaches = course.instructor_id === me.id;
        return {
            teaches,
            enrolled: db.enrollments.some((e) => e.student_id === me.id && e.course_id === course.id),
            course: {
                ...withTeacher(course), materials: [],
                quizzes: db.quizzes.filter((q) => q.course_id === course.id && (teaches || q.is_published)).map(without),
                assignments: db.assignments.filter((a) => a.course_id === course.id)
            }
        };
    }],
    ['POST', '/courses/:id/enroll', ({ me, p }) => {
        if (!db.enrollments.some((e) => e.student_id === me.id && e.course_id === p.id)) db.enrollments.push({ student_id: me.id, course_id: p.id });
        return {};
    }],
    ['POST', '/courses/:id/assignments', ({ p, body }) => {
        const assignment = { ...body, id: id(), course_id: p.id };
        db.assignments.push(assignment);
        return { assignment };
    }],
    ['GET', '/courses/:id/assignments/:aid/submissions', ({ me, p }) => ({
        submissions: db.submissions.filter((s) => s.assignment_id === p.aid && (me.role === 'teacher' || s.student_id === me.id))
            .map((s) => ({ ...s, student: person(s.student_id) }))
    })],
    ['POST', '/courses/:id/assignments/:aid/submissions', ({ me, p, body }) => {
        const assignment = find(db.assignments, p.aid, 'Assignment');
        if (new Date() > new Date(assignment.due_date)) fail('The deadline has passed', 403);
        let submission = db.submissions.find((s) => s.assignment_id === p.aid && s.student_id === me.id);
        if (submission?.grade != null) fail('This work has already been graded', 409);
        if (!submission) db.submissions.push(submission = { id: id(), assignment_id: p.aid, student_id: me.id, grade: null });
        Object.assign(submission, { content: body.content, submitted_at: new Date().toISOString() });
        return { submission };
    }],
    ['PUT', '/courses/:id/assignments/:aid/submissions/:sid/grade', ({ p, body }) => {
        const { total_marks } = find(db.assignments, p.aid, 'Assignment');
        if (!Number.isInteger(body.grade) || body.grade < 0 || body.grade > total_marks) fail(`The grade must be a whole number from 0 to ${total_marks}`);
        return { submission: Object.assign(find(db.submissions, p.sid, 'Submission'), body) };
    }],
    ['GET', '/quizzes/history', ({ me }) => ({
        history: db.attempts.filter((a) => a.student_id === me.id && a.is_completed).reverse().map((a) => {
            const quiz = db.quizzes.find((q) => q.id === a.quiz_id);
            return { ...a, quiz: { ...without(quiz), course: db.courses.find((c) => c.id === quiz.course_id) } };
        })
    })],
    ['POST', '/quizzes', ({ body }) => {
        const quiz = { is_published: false, ...body, id: id(), questions: [] };
        db.quizzes.push(quiz);
        return { quiz };
    }],
    ['PUT', '/quizzes/:id', ({ p, body }) => ({ quiz: Object.assign(find(db.quizzes, p.id, 'Quiz'), body) })],
    ['POST', '/quizzes/:id/questions', ({ p, body }) => {
        find(db.quizzes, p.id, 'Quiz').questions.push({ marks: 1, ...body, id: id() });
        return {};
    }],
    ['GET', '/quizzes/:id', ({ me, p }) => {
        const quiz = find(db.quizzes, p.id, 'Quiz');
        const done = db.attempts.some((a) => a.quiz_id === p.id && a.student_id === me.id && a.is_completed);
        const canAttempt = !done || quiz.quiz_type === 'practice';
        return {
            canAttempt,
            reason: canAttempt ? null : 'You have already completed this quiz',
            quiz: {
                ...quiz, course: db.courses.find((c) => c.id === quiz.course_id),
                questions: quiz.questions.map(({ correct_answer, ...q }) => (done ? { ...q, correct_answer } : q))
            }
        };
    }],
    ['GET', '/quizzes/:id/leaderboard', ({ p }) => ({
        leaderboard: db.attempts.filter((a) => a.quiz_id === p.id && a.is_completed)
            .sort((a, b) => b.percentage - a.percentage || a.total_time - b.total_time).slice(0, 10)
            .map((a) => ({ ...a, student: person(a.student_id) }))
    })],
    ['POST', '/quizzes/:id/start', ({ me, p }) => {
        const quiz = find(db.quizzes, p.id, 'Quiz');
        let attempt = db.attempts.find((a) => a.quiz_id === p.id && a.student_id === me.id && !a.is_completed);
        if (!attempt) db.attempts.push(attempt = { id: id(), quiz_id: p.id, student_id: me.id, start_time: new Date().toISOString(), is_completed: false });
        return { attempt_id: attempt.id, start_time: attempt.start_time, time_limit: quiz.time_limit };
    }],
    ['POST', '/quizzes/attempts/:id/submit', ({ me, p, body }) => {
        const attempt = find(db.attempts, p.id, 'Quiz attempt');
        const quiz = find(db.quizzes, attempt.quiz_id, 'Quiz');
        const elapsed = (Date.now() - new Date(attempt.start_time)) / 1000;
        const late = Boolean(quiz.time_limit) && elapsed > quiz.time_limit * 60 + 15;
        const questions = quiz.questions.map((q) => ({
            question_id: q.id, user_answer: body.answers[q.id], correct_answer: q.correct_answer, marks: q.marks,
            is_correct: !late && body.answers[q.id]?.trim().toLowerCase() === q.correct_answer.trim().toLowerCase()
        }));
        const total_marks = questions.reduce((sum, q) => sum + q.marks, 0);
        const score = questions.reduce((sum, q) => sum + (q.is_correct ? q.marks : 0), 0);
        const percentage = Math.round((score / total_marks) * 10000) / 100;
        const today = new Date().toDateString();
        if (!db.attempts.some((a) => a.student_id === me.id && a.is_completed && new Date(a.end_time).toDateString() === today)) me.study_streak += 1;
        Object.assign(attempt, { is_completed: true, end_time: new Date().toISOString(), total_time: Math.floor(elapsed), score, percentage });
        return { late, results: { score, total_marks, percentage, questions } };
    }]
].map(([method, pattern, run]) => ({
    method, run, regex: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`)
}));

export async function handle(method, path, body, token) {
    const [route, search] = path.split('?');
    for (const { method: m, regex, run } of routes) {
        const match = m === method && route.match(regex);
        if (!match) continue;
        const me = db.users.find((u) => u.id === token);
        if (!me && !/^\/auth\/(login|register)$/.test(route)) fail('Please sign in again', 401);
        const answer = structuredClone(run({ me, body, p: match.groups || {}, query: new URLSearchParams(search) }));
        if (method !== 'GET') save();
        return answer;
    }
    return fail('Not available in the demo', 404);
}
