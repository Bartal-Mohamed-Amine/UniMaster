const bcrypt = require('bcryptjs');

// Demo accounts, all with the password "demo-password". Never run in production.
exports.seed = async (knex) => {
    if (process.env.NODE_ENV === 'production') throw new Error('Demo data is not for production');

    await knex('courses').del();
    await knex('users').where('email', 'like', '%@demo.unimaster').del();

    const password_hash = await bcrypt.hash('demo-password', 12);
    const user = (role, first_name, last_name) => ({
        email: `${role}@demo.unimaster`, password_hash, role, first_name, last_name
    });
    const [, teacher, student] = await knex('users')
        .insert([user('admin', 'Demo', 'Admin'), user('teacher', 'Demo', 'Teacher'), user('student', 'Demo', 'Student')])
        .returning('id');

    const [course] = await knex('courses').insert({
        course_code: 'DB301', title: 'Databases', instructor_id: teacher.id, credits: 4,
        semester: 'Fall', year: 2026, department: 'Computer Science', difficulty_level: 'intermediate'
    }).returning('id');
    await knex('enrollments').insert({ student_id: student.id, course_id: course.id });

    const [quiz] = await knex('quizzes').insert({
        course_id: course.id, title: 'Keys and queries', total_questions: 1, total_marks: 1,
        quiz_type: 'practice', is_published: true, created_by: teacher.id
    }).returning('id');
    await knex('questions').insert({
        quiz_id: quiz.id, question_type: 'multiple_choice', question_text: 'What identifies a row uniquely?',
        options: JSON.stringify({ A: 'Primary key', B: 'View', C: 'Index' }), correct_answer: 'A'
    });
};
