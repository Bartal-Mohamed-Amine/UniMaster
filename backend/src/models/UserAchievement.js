const { Model } = require('objection');

class UserAchievement extends Model {
    static get tableName() {
        return 'user_achievements';
    }

    static get relationMappings() {
        const User = require('./User');
        const Achievement = require('./Achievement');

        return {
            user: {
                relation: Model.BelongsToOneRelation,
                modelClass: User,
                join: {
                    from: 'user_achievements.user_id',
                    to: 'users.id'
                }
            },
            achievement: {
                relation: Model.BelongsToOneRelation,
                modelClass: Achievement,
                join: {
                    from: 'user_achievements.achievement_id',
                    to: 'achievements.id'
                }
            }
        };
    }

    // Methods
    async $beforeInsert() {
        this.earned_at = new Date().toISOString();
    }
}

module.exports = UserAchievement;