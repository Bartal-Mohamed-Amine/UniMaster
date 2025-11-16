exports.up = function(knex) {
  return knex.schema.createTable('users', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('email', 255).unique().notNullable();
    table.string('password_hash', 255).notNullable();
    table.string('first_name', 100).notNullable();
    table.string('last_name', 100).notNullable();
    table.string('student_id', 50).unique();
    table.enum('role', ['student', 'teacher', 'admin']).defaultTo('student');
    table.string('major', 100);
    table.integer('year_level');
    table.decimal('gpa', 3, 2).defaultTo(0.00);
    table.integer('total_credits').defaultTo(0);
    table.integer('study_streak').defaultTo(0);
    table.string('profile_picture');
    table.boolean('is_active').defaultTo(true);
    table.boolean('email_verified').defaultTo(false);
    table.integer('token_version').defaultTo(1);
    table.timestamps(true, true);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('users');
};