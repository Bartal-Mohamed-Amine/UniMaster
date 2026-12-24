const id = (table, knex) => table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
const ref = (table, column, target, onDelete = 'CASCADE') =>
    table.uuid(column).references('id').inTable(target).onDelete(onDelete).index();

exports.up = async function (knex) {
    await knex.schema.createTable('courses', (t) => {
        id(t, knex);
        t.string('course_code', 20).notNullable();
        t.string('title', 255).notNullable();
        t.text('description');
        ref(t, 'instructor_id', 'users', 'SET NULL');
        t.integer('credits').notNullable();
        t.enum('semester', ['Fall', 'Spring', 'Summer']).notNullable();
        t.integer('year').notNullable();
        t.string('department', 100);
        t.enum('difficulty_level', ['beginner', 'intermediate', 'advanced']);
        t.boolean('is_active').notNullable().defaultTo(true);
        t.timestamps(true, true);
        t.unique(['course_code', 'semester', 'year']);
    });

    await knex.schema.createTable('enrollments', (t) => {
        id(t, knex);
        ref(t, 'student_id', 'users').notNullable();
        ref(t, 'course_id', 'courses').notNullable();
        t.timestamp('enrollment_date').defaultTo(knex.fn.now());
        t.integer('progress_percentage').notNullable().defaultTo(0);
        t.string('current_grade', 5).defaultTo('N/A');
        t.string('final_grade', 5);
        t.enum('status', ['active', 'completed', 'dropped', 'pending']).notNullable().defaultTo('active');
        t.unique(['student_id', 'course_id']);
    });

    await knex.schema.createTable('quizzes', (t) => {
        id(t, knex);
        ref(t, 'course_id', 'courses').notNullable();
        t.string('title', 255).notNullable();
        t.text('description');
        t.text('instructions');
        t.integer('time_limit').comment('minutes');
        t.integer('total_questions').notNullable();
        t.integer('total_marks').notNullable();
        t.integer('passing_marks').notNullable().defaultTo(0);
        t.enum('difficulty_level', ['easy', 'medium', 'hard']);
        t.enum('quiz_type', ['practice', 'graded', 'timed']).notNullable().defaultTo('practice');
        t.boolean('is_published').notNullable().defaultTo(false);
        t.timestamp('scheduled_date');
        t.timestamp('due_date');
        ref(t, 'created_by', 'users', 'SET NULL');
        t.timestamps(true, true);
    });

    await knex.schema.createTable('questions', (t) => {
        id(t, knex);
        ref(t, 'quiz_id', 'quizzes').notNullable();
        t.enum('question_type', [
            'multiple_choice', 'true_false', 'short_answer', 'essay', 'matching', 'fill_blank'
        ]).notNullable();
        t.text('question_text').notNullable();
        t.jsonb('options');
        t.text('correct_answer').notNullable();
        t.text('explanation');
        t.integer('marks').notNullable().defaultTo(1);
        t.enum('difficulty', ['easy', 'medium', 'hard']);
        t.integer('order_index');
        t.timestamp('created_at').defaultTo(knex.fn.now());
    });

    await knex.schema.createTable('quiz_attempts', (t) => {
        id(t, knex);
        ref(t, 'student_id', 'users').notNullable();
        ref(t, 'quiz_id', 'quizzes').notNullable();
        t.timestamp('start_time').notNullable().defaultTo(knex.fn.now());
        t.timestamp('end_time');
        t.integer('total_time').comment('seconds');
        t.integer('score').notNullable().defaultTo(0);
        t.double('percentage').notNullable().defaultTo(0);
        t.boolean('is_completed').notNullable().defaultTo(false);
        t.jsonb('answers');
        t.string('ip_address', 45);
        t.text('user_agent');
    });

    await knex.schema.createTable('course_materials', (t) => {
        id(t, knex);
        ref(t, 'course_id', 'courses').notNullable();
        ref(t, 'uploaded_by', 'users', 'SET NULL');
        t.string('title', 255).notNullable();
        t.text('description');
        t.string('file_type', 150);
        t.string('file_url').notNullable();
        t.bigInteger('file_size');
        t.string('category', 50).defaultTo('general');
        t.integer('download_count').notNullable().defaultTo(0);
        t.timestamp('created_at').defaultTo(knex.fn.now());
    });

    await knex.schema.createTable('assignments', (t) => {
        id(t, knex);
        ref(t, 'course_id', 'courses').notNullable();
        t.string('title', 255).notNullable();
        t.text('description');
        t.text('instructions');
        t.integer('total_marks').notNullable().defaultTo(100);
        t.timestamp('due_date').notNullable();
        t.boolean('allow_late_submission').notNullable().defaultTo(false);
        ref(t, 'created_by', 'users', 'SET NULL');
        t.timestamps(true, true);
    });

    await knex.schema.createTable('submissions', (t) => {
        id(t, knex);
        ref(t, 'assignment_id', 'assignments').notNullable();
        ref(t, 'student_id', 'users').notNullable();
        t.text('content');
        t.string('file_url');
        t.timestamp('submitted_at').defaultTo(knex.fn.now());
        t.boolean('is_late').notNullable().defaultTo(false);
        t.integer('grade');
        t.text('feedback');
        ref(t, 'graded_by', 'users', 'SET NULL');
        t.timestamp('graded_at');
    });

    await knex.schema.createTable('achievements', (t) => {
        id(t, knex);
        t.string('name', 100).notNullable().unique();
        t.text('description');
        t.string('icon', 50);
    });

    await knex.schema.createTable('user_achievements', (t) => {
        id(t, knex);
        ref(t, 'user_id', 'users').notNullable();
        ref(t, 'achievement_id', 'achievements').notNullable();
        t.timestamp('earned_at').defaultTo(knex.fn.now());
        t.unique(['user_id', 'achievement_id']);
    });

    await knex.schema.createTable('notifications', (t) => {
        id(t, knex);
        ref(t, 'user_id', 'users').notNullable();
        t.string('title', 255).notNullable();
        t.text('message');
        t.boolean('is_read').notNullable().defaultTo(false);
        t.timestamp('created_at').defaultTo(knex.fn.now());
    });

    await knex.schema.createTable('chat_messages', (t) => {
        id(t, knex);
        ref(t, 'user_id', 'users').notNullable();
        t.enum('message_type', ['user', 'ai']).notNullable();
        t.text('message_text').notNullable();
        t.text('context');
        t.timestamp('created_at').defaultTo(knex.fn.now());
    });
};

exports.down = async function (knex) {
    const tables = [
        'chat_messages', 'notifications', 'user_achievements', 'achievements', 'submissions',
        'assignments', 'course_materials', 'quiz_attempts', 'questions', 'quizzes', 'enrollments', 'courses'
    ];
    for (const table of tables) {
        await knex.schema.dropTableIfExists(table);
    }
};
