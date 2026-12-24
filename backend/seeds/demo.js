const bcrypt = require('bcryptjs');
const sample = require('../../web/sample-data.json'); // the static demo starts from the same file

const days = (n) => new Date(Date.now() + n * 86400000).toISOString();
const later = (iso, seconds) => new Date(new Date(iso).getTime() + seconds * 1000).toISOString();

// Demo accounts, all with the password "demo-password". Never run in production.
exports.seed = async (knex) => {
    if (process.env.NODE_ENV === 'production') throw new Error('Demo data is not for production');

    const old = knex('users').where('email', 'like', '%@demo.unimaster').select('id');
    await knex('courses').whereIn('instructor_id', old).del();
    await knex('users').where('email', 'like', '%@demo.unimaster').del();

    const add = async (table, row) => (await knex(table).insert(row).returning('id'))[0].id;
    const password_hash = await bcrypt.hash('demo-password', 12);
    const user = (role, details) => add('users', { ...details, role, password_hash, email: `${role}@demo.unimaster` });
    await user('admin', { first_name: 'Demo', last_name: 'Admin' });
    const teacher = await user('teacher', sample.teacher);
    const student = await user('student', sample.student);

    for (const { joined, materials, quizzes, assignments, ...course } of sample.courses) {
        const course_id = await add('courses', { ...course, instructor_id: teacher, semester: 'Fall', year: 2026 });
        if (joined) await add('enrollments', { student_id: student, course_id });

        for (const { questions, taken = [], ...quiz } of quizzes) {
            const quiz_id = await add('quizzes', {
                ...quiz, course_id, created_by: teacher, is_published: true,
                total_questions: questions.length, total_marks: questions.length
            });
            await knex('questions').insert(questions.map(([question_text, [A, B, C, D], right, explanation], order_index) => ({
                quiz_id, question_type: 'multiple_choice', question_text, explanation, order_index,
                options: JSON.stringify({ A, B, C, D }), correct_answer: 'ABCD'[right]
            })));
            for (const { days_ago, right, seconds } of taken) {
                const start_time = days(-days_ago);
                await add('quiz_attempts', {
                    quiz_id, student_id: student, start_time, end_time: later(start_time, seconds), total_time: seconds,
                    score: right, percentage: (right / questions.length) * 100, is_completed: true, answers: '{}'
                });
            }
        }
        for (const { due_in, work, ...assignment } of assignments) {
            const assignment_id = await add('assignments', { ...assignment, course_id, created_by: teacher, due_date: days(due_in) });
            if (!work) continue;
            const { days_ago, ...answer } = work;
            await add('submissions', { ...answer, assignment_id, student_id: student, submitted_at: days(-days_ago), graded_by: teacher });
        }
    }
};
