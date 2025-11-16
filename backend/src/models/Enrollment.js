const { Model } = require('objection');

class Enrollment extends Model {
    static get tableName() {
        return 'enrollments';
    }

    static get idColumn() {
        return 'id';
    }

    static get jsonSchema() {
        return {
            type: 'object',
            required: ['student_id', 'course_id'],
            properties: {
                id: { type: 'string', format: 'uuid' },
                student_id: { type: 'string', format: 'uuid' },
                course_id: { type: 'string', format: 'uuid' },
                enrollment_date: { type: 'string', format: 'date-time' },
                progress_percentage: { type: 'integer', minimum: 0, maximum: 100, default: 0 },
                current_grade: { type: ['string', 'null'], maxLength: 5, default: 'N/A' },
                final_grade: { type: ['string', 'null'], maxLength: 5 },
                status: { 
                    type: 'string', 
                    enum: ['active', 'completed', 'dropped', 'pending'],
                    default: 'active'
                }
            }
        };
    }

    static get relationMappings() {
        const User = require('./User');
        const Course = require('./Course');

        return {
            student: {
                relation: Model.BelongsToOneRelation,
                modelClass: User,
                join: {
                    from: 'enrollments.student_id',
                    to: 'users.id'
                }
            },
            course: {
                relation: Model.BelongsToOneRelation,
                modelClass: Course,
                join: {
                    from: 'enrollments.course_id',
                    to: 'courses.id'
                }
            }
        };
    }

    // Methods
    async $beforeInsert() {
        this.enrollment_date = new Date().toISOString();
    }

    // Static methods
    static findByStudentAndCourse(studentId, courseId) {
        return this.query().findOne({ student_id: studentId, course_id: courseId });
    }

    static async enrollStudent(studentId, courseId) {
        const existingEnrollment = await this.findByStudentAndCourse(studentId, courseId);
        
        if (existingEnrollment) {
            if (existingEnrollment.status === 'dropped') {
                // Reactivate enrollment
                return existingEnrollment.$query().patchAndFetch({ status: 'active' });
            }
            return existingEnrollment;
        }

        return this.query().insert({ student_id: studentId, course_id: courseId });
    }

    static async updateProgress(enrollmentId, progressPercentage) {
        return this.query()
            .findById(enrollmentId)
            .patch({ progress_percentage: progressPercentage });
    }
}

module.exports = Enrollment;