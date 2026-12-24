const { Model } = require('objection');

class Submission extends Model {
    static get tableName() {
        return 'submissions';
    }

    static get relationMappings() {
        const Assignment = require('./Assignment');
        const User = require('./User');

        return {
            assignment: {
                relation: Model.BelongsToOneRelation,
                modelClass: Assignment,
                join: {
                    from: 'submissions.assignment_id',
                    to: 'assignments.id'
                }
            },
            student: {
                relation: Model.BelongsToOneRelation,
                modelClass: User,
                join: {
                    from: 'submissions.student_id',
                    to: 'users.id'
                }
            },
            gradedBy: {
                relation: Model.BelongsToOneRelation,
                modelClass: User,
                join: {
                    from: 'submissions.graded_by',
                    to: 'users.id'
                }
            }
        };
    }

    // Virtual properties
    get isGraded() {
        return this.grade !== null;
    }

    get isLate() {
        return this.is_late;
    }

    // Static methods
    static async getStudentSubmissions(studentId, assignmentId = null) {
        let query = this.query()
            .where('student_id', studentId)
            .withGraphFetched('[assignment, gradedBy]')
            .orderBy('submitted_at', 'desc');

        if (assignmentId) {
            query = query.where('assignment_id', assignmentId);
        }

        return query;
    }
}

module.exports = Submission;