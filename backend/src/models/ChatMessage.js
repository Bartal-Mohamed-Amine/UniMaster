const { Model } = require('objection');

class ChatMessage extends Model {
    static get tableName() {
        return 'chat_messages';
    }

    static get relationMappings() {
        const User = require('./User');

        return {
            user: {
                relation: Model.BelongsToOneRelation,
                modelClass: User,
                join: {
                    from: 'chat_messages.user_id',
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
    static async getConversation(userId, limit = 50, offset = 0) {
        return this.query()
            .where('user_id', userId)
            .orderBy('created_at', 'desc')
            .limit(limit)
            .offset(offset);
    }
}

module.exports = ChatMessage;