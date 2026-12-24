exports.up = (knex) => knex.schema.alterTable('submissions', (t) => {
    t.unique(['assignment_id', 'student_id']);
});

exports.down = (knex) => knex.schema.alterTable('submissions', (t) => {
    t.dropUnique(['assignment_id', 'student_id']);
});
