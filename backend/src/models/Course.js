const { Model } = require('objection');

class Course extends Model {
    static get tableName() {
        return 'courses';
    }

    static get idColumn() {
        return 'id';
    }

    static get jsonSchema() {
        return {
            type: 'object',
            required: ['course_code', 'title', 'credits', 'semester', 'year'],
            properties: {
                id: { type: 'string', format: 'uuid' },
                course_code: { type: 'string', minLength: 1, maxLength: 20 },
                title: { type: 'string', minLength: 1, maxLength: 255 },
                description: { type: ['string', 'null'] },
                instructor_id: { type: ['string', 'null'], format: 'uuid' },
                credits: { type: 'integer', minimum: 1, maximum: 10 },
                semester: { type: 'string', enum: ['Fall', 'Spring', 'Summer'] },
                year: { type: 'integer', minimum: 2020, maximum: 2050 },
                department: { type: ['string', 'null'], maxLength: 100 },
                difficulty_level: { 
                    type: ['string', 'null'], 
                    enum: ['beginner', 'intermediate', 'advanced'] 
                },
                is_active: { type: 'boolean', default: true }
            }
        };
    }

    static get relationMappings() {
        const User = require('./User');
        const Enrollment = require('./Enrollment');
        const Quiz = require('./Quiz');
        const CourseMaterial = require('./CourseMaterial');
        const Assignment = require('./Assignment');

        return {
            instructor: {
                relation: Model.BelongsToOneRelation,
                modelClass: User,
                join: {
                    from: 'courses.instructor_id',
                    to: 'users.id'
                }
            },
            enrollments: {
                relation: Model.HasManyRelation,
                modelClass: Enrollment,
                join: {
                    from: 'courses.id',
                    to: 'enrollments.course_id'
                }
            },
            students: {
                relation: Model.ManyToManyRelation,
                modelClass: User,
                join: {
                    from: 'courses.id',
                    through: {
                        from: 'enrollments.course_id',
                        to: 'enrollments.student_id'
                    },
                    to: 'users.id'
                }
            },
            quizzes: {
                relation: Model.HasManyRelation,
                modelClass: Quiz,
                join: {
                    from: 'courses.id',
                    to: 'quizzes.course_id'
                }
            },
            materials: {
                relation: Model.HasManyRelation,
                modelClass: CourseMaterial,
                join: {
                    from: 'courses.id',
                    to: 'course_materials.course_id'
                }
            },
            assignments: {
                relation: Model.HasManyRelation,
                modelClass: Assignment,
                join: {
                    from: 'courses.id',
                    to: 'assignments.course_id'
                }
            }
        };
    }

    // Virtual properties
    get courseIdentifier() {
        return `${this.course_code} - ${this.title}`;
    }

    get isCurrentlyActive() {
        return this.is_active;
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
    static findByCourseCode(courseCode) {
        return this.query().findOne({ course_code: courseCode });
    }

    static async getCourseStats(courseId) {
        const course = await this.query()
            .findById(courseId)
            .withGraphFetched('[enrollments, quizzes, materials, assignments]');

        if (!course) return null;

        return {
            totalStudents: course.enrollments?.length || 0,
            totalQuizzes: course.quizzes?.length || 0,
            totalMaterials: course.materials?.length || 0,
            totalAssignments: course.assignments?.length || 0,
            averageProgress: course.enrollments?.reduce((acc, enrollment) => acc + enrollment.progress_percentage, 0) / (course.enrollments?.length || 1) || 0,
            activeStudents: course.enrollments?.filter(e => e.status === 'active').length || 0
        };
    }

    static async searchCourses(searchTerm, filters = {}) {
        let query = this.query()
            .where('is_active', true)
            .where(function() {
                this.where('title', 'ilike', `%${searchTerm}%`)
                    .orWhere('course_code', 'ilike', `%${searchTerm}%`)
                    .orWhere('description', 'ilike', `%${searchTerm}%`);
            });

        // Apply filters
        if (filters.semester) {
            query = query.where('semester', filters.semester);
        }
        
        if (filters.year) {
            query = query.where('year', filters.year);
        }
        
        if (filters.department) {
            query = query.where('department', filters.department);
        }
        
        if (filters.difficulty_level) {
            query = query.where('difficulty_level', filters.difficulty_level);
        }

        return query.withGraphFetched('instructor');
    }

    static async getUserCourses(userId, role = 'student') {
        if (role === 'teacher') {
            return this.query()
                .where('instructor_id', userId)
                .withGraphFetched('[enrollments.student, quizzes, materials]')
                .orderBy('created_at', 'desc');
        } else {
            // For students, get enrolled courses
            return this.query()
                .select('courses.*')
                .join('enrollments', 'courses.id', 'enrollments.course_id')
                .where('enrollments.student_id', userId)
                .where('enrollments.status', 'active')
                .withGraphFetched('[instructor, quizzes, materials]')
                .orderBy('enrollments.enrollment_date', 'desc');
        }
    }
}

module.exports = Course;