const { Model } = require('objection');

class Notification extends Model {
    static get tableName() {
        return 'notifications';
    }

    static get relationMappings() {
        const User = require('./User');

        return {
            user: {
                relation: Model.BelongsToOneRelation,
                modelClass: User,
                join: {
                    from: 'notifications.user_id',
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
    static async markAsRead(notificationId, userId) {
        return this.query()
            .findById(notificationId)
            .where('user_id', userId)
            .patch({ is_read: true });
    }

    static async markAllAsRead(userId) {
        return this.query()
            .where('user_id', userId)
            .where('is_read', false)
            .patch({ is_read: true });
    }

    static async getUnreadCount(userId) {
        const result = await this.query()
            .where('user_id', userId)
            .where('is_read', false)
            .count('* as count')
            .first();
        
        return parseInt(result.count);
    }
}

module.exports = Notification;