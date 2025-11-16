const { Model } = require('objection');

class CourseMaterial extends Model {
    static get tableName() {
        return 'course_materials';
    }

    static get idColumn() {
        return 'id';
    }

    static get relationMappings() {
        const Course = require('./Course');
        const User = require('./User');

        return {
            course: {
                relation: Model.BelongsToOneRelation,
                modelClass: Course,
                join: {
                    from: 'course_materials.course_id',
                    to: 'courses.id'
                }
            },
            uploadedBy: {
                relation: Model.BelongsToOneRelation,
                modelClass: User,
                join: {
                    from: 'course_materials.uploaded_by',
                    to: 'users.id'
                }
            }
        };
    }

    // Methods
    async $beforeInsert() {
        this.created_at = new Date().toISOString();
    }

    // Static methods
    static async incrementDownloadCount(materialId) {
        return this.query()
            .findById(materialId)
            .patch({ download_count: this.raw('download_count + 1') });
    }
}

module.exports = CourseMaterial;