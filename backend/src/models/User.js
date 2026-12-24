const { Model } = require('objection');

class User extends Model {
    static get tableName() {
        return 'users';
    }

    static get idColumn() {
        return 'id';
    }

    static get jsonSchema() {
        return {
            type: 'object',
            required: ['email', 'password_hash', 'first_name', 'last_name'],
            properties: {
                id: { type: 'string', format: 'uuid' },
                email: { type: 'string', format: 'email' },
                password_hash: { type: 'string', minLength: 60 },
                first_name: { type: 'string', minLength: 1, maxLength: 100 },
                last_name: { type: 'string', minLength: 1, maxLength: 100 },
                student_id: { type: ['string', 'null'], maxLength: 50 },
                role: { 
                    type: 'string', 
                    enum: ['student', 'teacher', 'admin'],
                    default: 'student'
                },
                major: { type: ['string', 'null'], maxLength: 100 },
                year_level: { type: ['integer', 'null'], minimum: 1, maximum: 8 },
                gpa: { type: 'number', minimum: 0, maximum: 4 },
                total_credits: { type: 'integer', minimum: 0, default: 0 },
                study_streak: { type: 'integer', minimum: 0, default: 0 },
                profile_picture: { type: ['string', 'null'] },
                is_active: { type: 'boolean', default: true },
                email_verified: { type: 'boolean', default: false },
                token_version: { type: 'integer', default: 1 }
            }
        };
    }

    static get relationMappings() {
        const Course = require('./Course');
        const Enrollment = require('./Enrollment');
        const QuizAttempt = require('./QuizAttempt');
        const UserAchievement = require('./UserAchievement');
        const Notification = require('./Notification');
        const ChatMessage = require('./ChatMessage');

        return {
            enrollments: {
                relation: Model.HasManyRelation,
                modelClass: Enrollment,
                join: {
                    from: 'users.id',
                    to: 'enrollments.student_id'
                }
            },
            courses: {
                relation: Model.ManyToManyRelation,
                modelClass: Course,
                join: {
                    from: 'users.id',
                    through: {
                        from: 'enrollments.student_id',
                        to: 'enrollments.course_id'
                    },
                    to: 'courses.id'
                }
            },
            taughtCourses: {
                relation: Model.HasManyRelation,
                modelClass: Course,
                join: {
                    from: 'users.id',
                    to: 'courses.instructor_id'
                }
            },
            quizAttempts: {
                relation: Model.HasManyRelation,
                modelClass: QuizAttempt,
                join: {
                    from: 'users.id',
                    to: 'quiz_attempts.student_id'
                }
            },
            achievements: {
                relation: Model.HasManyRelation,
                modelClass: UserAchievement,
                join: {
                    from: 'users.id',
                    to: 'user_achievements.user_id'
                }
            },
            notifications: {
                relation: Model.HasManyRelation,
                modelClass: Notification,
                join: {
                    from: 'users.id',
                    to: 'notifications.user_id'
                }
            },
            chatMessages: {
                relation: Model.HasManyRelation,
                modelClass: ChatMessage,
                join: {
                    from: 'users.id',
                    to: 'chat_messages.user_id'
                }
            }
        };
    }

    // Every JSON response goes through here, so the hash can never leak
    $formatJson(json) {
        const { password_hash, token_version, ...safe } = super.$formatJson(json);
        return safe;
    }

    // Virtual properties
    get fullName() {
        return `${this.first_name} ${this.last_name}`;
    }

    get isStudent() {
        return this.role === 'student';
    }

    get isTeacher() {
        return this.role === 'teacher';
    }

    get isAdmin() {
        return this.role === 'admin';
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
    static findByEmail(email) {
        return this.query().findOne({ email });
    }

    static findByStudentId(studentId) {
        return this.query().findOne({ student_id: studentId });
    }

    static async getDashboardStats(userId) {
        const user = await this.query()
            .findById(userId)
            .withGraphFetched('[enrollments.course, quizAttempts, achievements]');

        if (!user) return null;
        const finished = user.quizAttempts.filter((attempt) => attempt.is_completed);

        return {
            totalCourses: user.enrollments?.length || 0,
            completedCourses: user.enrollments?.filter(e => e.status === 'completed').length || 0,
            totalQuizzes: finished.length,
            averageScore: finished.reduce((sum, attempt) => sum + attempt.percentage, 0) / (finished.length || 1),
            achievements: user.achievements?.length || 0,
            studyStreak: user.study_streak || 0,
            currentGPA: user.gpa || 0,
            totalCredits: user.total_credits || 0
        };
    }

    // Call before saving a new attempt: compares today with the last completed one
    static async updateStudyStreak(userId) {
        const day = (offset) => {
            const d = new Date();
            d.setUTCDate(d.getUTCDate() + offset);
            return d.toISOString().slice(0, 10);
        };
        const last = await this.getLastStudyDate(userId);
        if (last === day(0)) return;

        await this.query()
            .findById(userId)
            .patch({ study_streak: last === day(-1) ? this.raw('study_streak + 1') : 1 });
    }

    static async getLastStudyDate(userId) {
        const QuizAttempt = require('./QuizAttempt');
        const last = await QuizAttempt.query()
            .where({ student_id: userId, is_completed: true })
            .orderBy('end_time', 'desc')
            .first();
        return last ? new Date(last.end_time).toISOString().slice(0, 10) : null;
    }
}

module.exports = User;