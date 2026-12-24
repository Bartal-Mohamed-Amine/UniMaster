process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.BCRYPT_ROUNDS = '4';
process.env.RATE_LIMIT_MAX_REQUESTS = '10000';
delete process.env.OPENAI_API_KEY;

const request = require('supertest');
const app = require('../server');
const { db } = require('../src/config/database');
const { User, Notification } = require('../src/models');

const api = (method, url, token) => {
    const call = request(app)[method](`/api${url}`);
    return token ? call.set('Authorization', `Bearer ${token}`) : call;
};
const password = 'correct-horse';
const signUp = async (name, role = 'student') => {
    const res = await api('post', '/auth/register').send({
        email: `${name}@uni.ma`, password, first_name: name, last_name: 'Test'
    });
    if (role !== 'student') await User.query().findById(res.body.user.id).patch({ role });
    return { ...res.body.user, token: res.body.token, refreshToken: res.body.refreshToken };
};

let teacher, rival, student, outsider, admin, course, quiz, questions;

beforeAll(async () => {
    await db.migrate.rollback(undefined, true);
    await db.migrate.latest();
    teacher = await signUp('teacher', 'teacher');
    rival = await signUp('rival', 'teacher');
    student = await signUp('student');
    outsider = await signUp('outsider');
    admin = await signUp('admin', 'admin');

    course = (await api('post', '/courses', teacher.token).send({
        course_code: 'DB301', title: 'Databases', credits: 4, semester: 'Fall', year: 2026
    })).body.course;
    quiz = (await api('post', '/quizzes', teacher.token).send({
        course_id: course.id, title: 'Keys', total_questions: 2, total_marks: 3,
        quiz_type: 'graded', is_published: true
    })).body.quiz;
    questions = [];
    for (const q of [
        { question_type: 'multiple_choice', question_text: 'Unique row id?', options: { A: 'Primary key', B: 'View' }, correct_answer: 'A', marks: 2 },
        { question_type: 'fill_blank', question_text: 'SQL verb to read rows', correct_answer: 'SELECT', marks: 1 }
    ]) {
        const res = await api('post', `/quizzes/${quiz.id}/questions`, teacher.token).send(q);
        questions.push(res.body.question);
    }
});

afterAll(() => db.destroy());

describe('accounts', () => {
    test('health check answers without a token', async () => {
        expect((await api('get', '/health')).status).toBe(200);
    });

    test('nobody can register as a teacher', async () => {
        const res = await api('post', '/auth/register').send({
            email: 'sneaky@uni.ma', password, first_name: 'S', last_name: 'T', role: 'teacher'
        });
        expect(res.status).toBe(201);
        expect(res.body.user.role).toBe('student');
    });

    test('login works, wrong password does not', async () => {
        const ok = await api('post', '/auth/login').send({ email: 'student@uni.ma', password });
        const bad = await api('post', '/auth/login').send({ email: 'student@uni.ma', password: 'nope' });
        expect([ok.status, bad.status]).toEqual([200, 401]);
    });

    test('changing the password revokes old refresh tokens', async () => {
        const user = await signUp('rotating');
        const refresh = () => api('post', '/auth/refresh').send({ refreshToken: user.refreshToken });
        expect((await refresh()).status).toBe(200);
        const changed = await api('put', '/auth/password', user.token)
            .send({ currentPassword: password, newPassword: 'battery-staple' });
        expect(changed.status).toBe(200);
        expect((await refresh()).status).toBe(401);
    });

    test('profile can be read and updated', async () => {
        const put = await api('put', '/auth/profile', student.token).send({ major: 'Big Data' });
        const get = await api('get', '/auth/profile', student.token);
        expect(put.status).toBe(200);
        expect(get.body.user.major).toBe('Big Data');
    });
});

describe('courses', () => {
    test('students cannot create courses', async () => {
        const res = await api('post', '/courses', student.token).send({
            course_code: 'X', title: 'X', credits: 1, semester: 'Fall', year: 2026
        });
        expect(res.status).toBe(403);
    });

    test('no response contains a password hash', async () => {
        const list = await api('get', '/courses?search=data', student.token);
        const one = await api('get', `/courses/${course.id}`, student.token);
        expect(list.body.courses[0].instructor.first_name).toBe('teacher');
        expect(list.body.pagination.total).toBe(1);
        expect(JSON.stringify([list.body, one.body])).not.toMatch(/password_hash|token_version/);
    });

    test('materials open only after enrolling', async () => {
        const url = `/courses/${course.id}/materials`;
        expect((await api('get', url, student.token)).status).toBe(403);
        expect((await api('post', `/courses/${course.id}/enroll`, student.token)).status).toBe(200);
        expect((await api('get', url, student.token)).status).toBe(200);
        expect((await api('get', url, outsider.token)).status).toBe(403);
        expect((await api('get', '/courses/my-courses', student.token)).body.total).toBe(1);
    });

    test('a teacher cannot edit another teacher\'s course', async () => {
        const change = { course_code: 'DB301', title: 'Hijacked', credits: 4, semester: 'Fall', year: 2026 };
        expect((await api('put', `/courses/${course.id}`, rival.token).send(change)).status).toBe(403);
        const own = await api('put', `/courses/${course.id}`, teacher.token).send({ ...change, title: 'Databases II' });
        expect(own.body.course.title).toBe('Databases II');
    });

    test('duplicate courses and malformed ids are client errors', async () => {
        const dup = await api('post', '/courses', teacher.token).send({
            course_code: 'DB301', title: 'Again', credits: 4, semester: 'Fall', year: 2026
        });
        expect(dup.status).toBe(409);
        expect((await api('get', '/courses/not-a-uuid', teacher.token)).status).toBe(400);
    });
});

describe('quizzes', () => {
    test('naming your own course does not unlock someone else\'s quiz', async () => {
        const mine = (await api('post', '/courses', rival.token).send({
            course_code: 'RV1', title: 'Rival', credits: 2, semester: 'Fall', year: 2026
        })).body.course;
        const res = await api('delete', `/quizzes/${quiz.id}`, rival.token).send({ course_id: mine.id });
        expect(res.status).toBe(403);
    });

    test('answers stay hidden until the quiz is submitted, then it is scored', async () => {
        const before = await api('get', `/quizzes/${quiz.id}`, student.token);
        expect(before.body.quiz.questions).toHaveLength(2);
        expect(JSON.stringify(before.body)).not.toContain('correct_answer');
        const listed = await api('get', '/quizzes/available', student.token);
        expect(JSON.stringify(listed.body)).not.toContain('correct_answer');

        const start = await api('post', `/quizzes/${quiz.id}/start`, student.token);
        expect(start.status).toBe(201);
        const submit = (answers, token) =>
            api('post', `/quizzes/attempts/${start.body.attempt_id}/submit`, token).send({ answers });

        expect((await submit(undefined, student.token)).status).toBe(400);
        expect((await submit({}, outsider.token)).status).toBe(404);

        const done = await submit({ [questions[0].id]: 'a', [questions[1].id]: 'delete' }, student.token);
        expect(done.body.results).toMatchObject({ score: 2, total_marks: 3, percentage: 66.67 });
        expect((await submit({}, student.token)).status).toBe(400);
        expect((await api('post', `/quizzes/${quiz.id}/start`, student.token)).status).toBe(403);

        const results = await api('get', `/quizzes/attempts/${start.body.attempt_id}/results`, student.token);
        expect(results.body.results.score).toBe(2);
        const stats = await api('get', `/quizzes/${quiz.id}/stats`, teacher.token);
        expect(stats.body.stats.totalAttempts).toBe(1);
        const board = await api('get', `/quizzes/${quiz.id}/leaderboard`, student.token);
        expect(board.body.leaderboard).toHaveLength(1);
        expect(JSON.stringify(board.body)).not.toMatch(/answers|ip_address|email/);
    });

    test('the first quiz of the day starts a study streak', async () => {
        const res = await api('get', '/users/dashboard', student.token);
        expect(res.body.dashboard).toMatchObject({ studyStreak: 1, totalQuizzes: 1, totalCourses: 1 });
    });
});

describe('notifications, admin and AI', () => {
    test('a user can only mark their own notifications as read', async () => {
        const note = await Notification.query().insert({ user_id: student.id, title: 'Quiz graded' });
        const url = `/users/notifications/${note.id}/read`;
        expect((await api('put', url, outsider.token)).status).toBe(404);
        expect((await api('put', url, student.token)).status).toBe(200);
    });

    test('admin routes are closed to teachers and work for admins', async () => {
        expect((await api('get', '/admin/users', teacher.token)).status).toBe(403);
        expect((await api('get', '/admin/analytics', admin.token)).body.analytics.overview.total_courses).toBe(2);
        expect((await api('get', '/admin/health', admin.token)).body.status).toBe('healthy');
        const bulk = await api('post', '/admin/users/bulk-create', admin.token).send({
            users: [{ email: 'new@uni.ma', password, first_name: 'N', last_name: 'U' }]
        });
        expect(bulk.status).toBe(201);
        expect((await api('post', '/auth/login').send({ email: 'new@uni.ma', password })).status).toBe(200);
    });

    test('AI routes say so when no key is configured', async () => {
        const res = await api('post', '/ai/chat', student.token).send({ message: 'Hello' });
        expect(res.status).toBe(503);
    });
});
