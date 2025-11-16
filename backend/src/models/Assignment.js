const { Model } = require('objection');

class Assignment extends Model {
    static get tableName() {
        return 'assignments';
    }

    static get relationMappings() {
        const Course = require('./Course');
        const User = require('./User');
        const Submission = require('./Submission');

        return {
            course: {
                relation: Model.BelongsToOneRelation,
                modelClass: Course,
                join: {
                    from: 'assignments.course_id',
                    to: 'courses.id'
                }
            },
            createdBy: {
                relation: Model.BelongsToOneRelation,
                modelClass: User,
                join: {
                    from: 'assignments.created_by',
                    to: 'users.id'
                }
            },
            submissions: {
                relation: Model.HasManyRelation,
                modelClass: Submission,
                join: {
                    from: 'assignments.id',
                    to: 'submissions.assignment_id'
                }
            }
        };
    }

    // Virtual properties
    get isOverdue() {
        return new Date() > new Date(this.due_date);
    }

    get allowsLateSubmission() {
        return this.allow_late_submission;
    }

    // Methods
    async $beforeInsert() {
        this.created_at = new Date().toISOString();
        this.updated_at = new Date().toISOString();
    }

    async $beforeUpdate() {
        this.updated_at = new Date().toISOString();
    }

    // Static methods
    static async getUpcomingAssignments(days = 7) {
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + days);

        return this.query()
            .where('due_date', '>=', new Date().toISOString())
            .where('due_date', '<=', futureDate.toISOString())
            .withGraphFetched('course')
            .orderBy('due_date', 'asc');
    }
}

module.exports = Assignment;