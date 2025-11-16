const { Model } = require('objection');

class Quiz extends Model {
    static get tableName() {
        return 'quizzes';
    }

    static get idColumn() {
        return 'id';
    }

    static get jsonSchema() {
        return {
            type: 'object',
            required: ['course_id', 'title', 'total_questions', 'total_marks'],
            properties: {
                id: { type: 'string', format: 'uuid' },
                course_id: { type: 'string', format: 'uuid' },
                title: { type: 'string', minLength: 1, maxLength: 255 },
                description: { type: ['string', 'null'] },
                instructions: { type: ['string', 'null'] },
                time_limit: { type: ['integer', 'null'], minimum: 1, maximum: 480 },
                total_questions: { type: 'integer', minimum: 1 },
                total_marks: { type: 'integer', minimum: 1 },
                passing_marks: { type: 'integer', minimum: 0, default: 0 },
                difficulty_level: { 
                    type: ['string', 'null'], 
                    enum: ['easy', 'medium', 'hard'] 
                },
                quiz_type: { 
                    type: 'string', 
                    enum: ['practice', 'graded', 'timed'],
                    default: 'practice'
                },
                is_published: { type: 'boolean', default: false },
                scheduled_date: { type: ['string', 'null'], format: 'date-time' },
                due_date: { type: ['string', 'null'], format: 'date-time' },
                created_by: { type: 'string', format: 'uuid' }
            }
        };
    }

    static get relationMappings() {
        const Course = require('./Course');
        const Question = require('./Question');
        const QuizAttempt = require('./QuizAttempt');
        const User = require('./User');

        return {
            course: {
                relation: Model.BelongsToOneRelation,
                modelClass: Course,
                join: {
                    from: 'quizzes.course_id',
                    to: 'courses.id'
                }
            },
            questions: {
                relation: Model.HasManyRelation,
                modelClass: Question,
                join: {
                    from: 'quizzes.id',
                    to: 'questions.quiz_id'
                }
            },
            attempts: {
                relation: Model.HasManyRelation,
                modelClass: QuizAttempt,
                join: {
                    from: 'quizzes.id',
                    to: 'quiz_attempts.quiz_id'
                }
            },
            creator: {
                relation: Model.BelongsToOneRelation,
                modelClass: User,
                join: {
                    from: 'quizzes.created_by',
                    to: 'users.id'
                }
            }
        };
    }

    // Virtual properties
    get isTimed() {
        return this.time_limit !== null;
    }

    get isGraded() {
        return this.quiz_type === 'graded';
    }

    get isAvailable() {
        const now = new Date();
        const scheduledDate = this.scheduled_date ? new Date(this.scheduled_date) : null;
        const dueDate = this.due_date ? new Date(this.due_date) : null;
        
        if (scheduledDate && now < scheduledDate) return false;
        if (dueDate && now > dueDate) return false;
        
        return this.is_published;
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
    static findByCourse(courseId) {
        return this.query().where('course_id', courseId);
    }

    static async getAvailableQuizzes(userId, courseId = null) {
        let query = this.query()
            .where('is_published', true)
            .where(function() {
                this.whereNull('scheduled_date')
                    .orWhere('scheduled_date', '<=', new Date().toISOString());
            })
            .where(function() {
                this.whereNull('due_date')
                    .orWhere('due_date', '>=', new Date().toISOString());
            });

        if (courseId) {
            query = query.where('course_id', courseId);
        }

        return query
            .withGraphFetched('[course, questions]')
            .modifyGraph('questions', builder => {
                builder.orderBy('order_index');
            });
    }

    static async getQuizStats(quizId) {
        const quiz = await this.query()
            .findById(quizId)
            .withGraphFetched('attempts');

        if (!quiz || !quiz.attempts) {
            return {
                totalAttempts: 0,
                averageScore: 0,
                highestScore: 0,
                lowestScore: 0,
                completionRate: 0
            };
        }

        const attempts = quiz.attempts.filter(a => a.is_completed);
        const totalAttempts = attempts.length;
        
        if (totalAttempts === 0) {
            return {
                totalAttempts: 0,
                averageScore: 0,
                highestScore: 0,
                lowestScore: 0,
                completionRate: 0
            };
        }

        const scores = attempts.map(a => a.percentage);
        const averageScore = scores.reduce((sum, score) => sum + score, 0) / totalAttempts;
        const highestScore = Math.max(...scores);
        const lowestScore = Math.min(...scores);
        const completionRate = (totalAttempts / quiz.attempts.length) * 100;

        return {
            totalAttempts,
            averageScore: Math.round(averageScore * 100) / 100,
            highestScore,
            lowestScore,
            completionRate: Math.round(completionRate * 100) / 100
        };
    }

    static async hasUserAttempted(quizId, userId) {
        const attempt = await this.query()
            .join('quiz_attempts', 'quizzes.id', 'quiz_attempts.quiz_id')
            .where('quizzes.id', quizId)
            .where('quiz_attempts.student_id', userId)
            .where('quiz_attempts.is_completed', true)
            .first();

        return !!attempt;
    }

    static async canUserAttempt(quizId, userId) {
        const quiz = await this.query().findById(quizId);
        
        if (!quiz || !quiz.isAvailable) {
            return { canAttempt: false, reason: 'Quiz is not available' };
        }

        const hasAttempted = await this.hasUserAttempted(quizId, userId);
        
        if (hasAttempted && quiz.quiz_type === 'practice') {
            return { canAttempt: true, reason: null }; // Allow retakes for practice quizzes
        }
        
        if (hasAttempted) {
            return { canAttempt: false, reason: 'You have already completed this quiz' };
        }

        return { canAttempt: true, reason: null };
    }
}

module.exports = Quiz;