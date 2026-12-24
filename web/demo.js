// A small stand-in for the API, used only by the public demo. It answers the
// same routes with the same shapes and stores its data in this browser.
import { ApiError } from './api.js';

const KEY = 'unimaster-demo-v2';
const id = () => Math.random().toString(36).slice(2, 10);
const days = (n) => new Date(Date.now() + n * 86400000).toISOString();

const later = (iso, seconds) => new Date(new Date(iso).getTime() + seconds * 1000).toISOString();

// Same starting data as `npm run db:seed` on the real server
function seed(sample) {
    const db = {
        users: ['student', 'teacher'].map((role) => ({
            study_streak: 0, ...sample[role], role, id: role, email: `${role}@demo.unimaster`, password: 'demo-password'
        })),
        courses: [], enrollments: [], quizzes: [], assignments: [], submissions: [], attempts: []
    };
    for (const { joined, materials, quizzes, assignments, ...course } of sample.courses) {
        const course_id = id();
        db.courses.push({
            ...course, id: course_id, semester: 'Fall', year: 2026, instructor_id: 'teacher', is_active: true,
            materials: materials.map(({ title, text }) => ({
                id: id(), title: `${title}.txt`, file_type: 'text/plain', file_size: new Blob([text]).size,
                file_url: `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`
            }))
        });
        if (joined) db.enrollments.push({ student_id: 'student', course_id });
        for (const { questions, taken = [], ...quiz } of quizzes) {
            const quiz_id = id();
            db.quizzes.push({
                ...quiz, id: quiz_id, course_id, is_published: true, total_questions: questions.length, total_marks: questions.length,
                questions: questions.map(([question_text, [A, B, C, D], right, explanation]) => ({
                    id: id(), question_type: 'multiple_choice', question_text, options: { A, B, C, D }, correct_answer: 'ABCD'[right], explanation, marks: 1
                }))
            });
            for (const { days_ago, right, seconds } of taken) {
                const start_time = days(-days_ago);
                db.attempts.push({
                    id: id(), quiz_id, student_id: 'student', start_time, end_time: later(start_time, seconds), total_time: seconds,
                    score: right, percentage: (right / questions.length) * 100, is_completed: true
                });
            }
        }
        for (const { due_in, work, ...assignment } of assignments) {
            const assignment_id = id();
            db.assignments.push({ ...assignment, id: assignment_id, course_id, due_date: days(due_in), allow_late_submission: false });
            if (work) db.submissions.push({ ...work, id: id(), assignment_id, student_id: 'student', submitted_at: days(-work.days_ago) });
        }
    }
    return db;
}

let db;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch { /* start fresh */ }
db = db || seed(await (await fetch(new URL('sample-data.json', import.meta.url))).json());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* memory only */ } };

const fail = (message, status = 400) => { throw new ApiError(message, status); };
const publicUser = ({ password, ...user }) => user;
const person = (userId) => publicUser(db.users.find((u) => u.id === userId));
const withTeacher = (course) => ({ ...course, instructor: person(course.instructor_id) });
const find = (list, itemId, what) => list.find((x) => x.id === itemId) || fail(`${what} not found`, 404);
const without = (quiz) => { const { questions, ...rest } = quiz; return rest; };

const isEnrolled = (me, courseId) => db.enrollments.some((e) => e.student_id === me.id && e.course_id === courseId);

// The real server asks OpenAI. The demo has no server, so it knows a few topics.
const topics = {
    calculus: 'Calculus is the mathematical study of continuous change. Differential calculus looks at rates of change and slopes. Integral calculus adds up quantities and areas under curves.',
    'machine learning': 'Machine learning lets a system learn from examples instead of following fixed rules. It looks for patterns in data, then uses them on data it has never seen.',
    'quantum physics': 'Quantum physics studies matter and energy at the scale of atoms. Energy comes in fixed amounts, and a particle can be in a mix of states until it is measured.',
    programming: 'Programming is writing instructions that a computer can follow, in order to solve a problem or automate a task.',
    'binary search': 'Binary search finds a value in a sorted list. Look at the middle: if the value is smaller, keep the left half, otherwise the right half. Each step halves the list, so a million items take about 20 steps.',
    recursion: 'A recursive function solves a problem by calling itself on a smaller version of it, until a base case small enough to answer directly.'
};
function answer(message) {
    const text = message.toLowerCase();
    const topic = Object.keys(topics).find((key) => text.includes(key));
    if (topic) return topics[topic];
    if (/^(hi|hello|hey|bonjour|salam)\b/.test(text)) return 'Hello! Ask me to explain a topic, for example binary search or calculus.';
    return `This is the demo, so I only know these topics: ${Object.keys(topics).join(', ')}. On the real server, your question goes to an OpenAI model.`;
}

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
    ['PUT', '/auth/profile', ({ me, body }) => ({ user: publicUser(Object.assign(me, body)) })],
    ['GET', '/users/overview', ({ me }) => {
        const student = me.role === 'student';
        const courses = db.courses.filter((c) => (student ? isEnrolled(me, c.id) : c.instructor_id === me.id));
        const has = (courseId) => courses.some((c) => c.id === courseId);
        const assignments = db.assignments.filter((a) => has(a.course_id));
        return {
            user: publicUser(me),
            courses: courses.map((c) => ({
                ...withTeacher(c),
                quizzes: db.quizzes.filter((q) => q.course_id === c.id && (!student || q.is_published)).map(without),
                assignments: assignments.filter((a) => a.course_id === c.id)
            })),
            attempts: db.attempts.filter((a) => a.student_id === me.id && a.is_completed).sort((a, b) => a.end_time.localeCompare(b.end_time)),
            submissions: db.submissions.filter((s) => (student ? s.student_id === me.id : assignments.some((a) => a.id === s.assignment_id))),
            students: db.enrollments.filter((e) => has(e.course_id)).length
        };
    }],
    ['POST', '/ai/chat', ({ body }) => ({ response: answer(body.message) })],
    ['GET', '/courses', ({ query }) => {
        const words = (query.get('search') || '').toLowerCase();
        const courses = db.courses.filter((c) => `${c.title} ${c.course_code} ${c.description}`.toLowerCase().includes(words)).map(withTeacher);
        return { courses };
    }],
    ['POST', '/courses', ({ me, body }) => {
        const course = { ...body, id: id(), instructor_id: me.id, is_active: true, materials: [] };
        db.courses.unshift(course);
        return { course };
    }],
    ['GET', '/courses/:id', ({ me, p }) => {
        const course = find(db.courses, p.id, 'Course');
        const teaches = course.instructor_id === me.id;
        return {
            teaches,
            enrolled: isEnrolled(me, course.id),
            course: {
                materials: [], ...withTeacher(course),
                quizzes: db.quizzes.filter((q) => q.course_id === course.id && (teaches || q.is_published)).map(without),
                assignments: db.assignments.filter((a) => a.course_id === course.id)
            }
        };
    }],
    ['POST', '/courses/:id/enroll', ({ me, p }) => {
        if (!isEnrolled(me, p.id)) db.enrollments.push({ student_id: me.id, course_id: p.id });
        return {};
    }],
    ['POST', '/courses/:id/materials', async ({ p, body }) => {
        const file = body.get('file');
        if (file.size > 500000) fail('The demo keeps files under 500 KB');
        const file_url = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(file);
        });
        const material = { id: id(), title: file.name, file_type: file.type, file_size: file.size, file_url };
        find(db.courses, p.id, 'Course').materials.push(material);
        return { material };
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
                questions: quiz.questions.map(({ correct_answer, explanation, ...q }) => (done ? { ...q, correct_answer, explanation } : q))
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
            question_id: q.id, user_answer: body.answers[q.id], correct_answer: q.correct_answer, explanation: q.explanation, marks: q.marks,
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
        const answer = structuredClone(await run({ me, body, p: match.groups || {}, query: new URLSearchParams(search) }));
        if (method !== 'GET') save();
        return answer;
    }
    return fail('Not available in the demo', 404);
}
