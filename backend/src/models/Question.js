const { Model } = require('objection');

class Question extends Model {
    static get tableName() {
        return 'questions';
    }

    static get idColumn() {
        return 'id';
    }

    static get jsonSchema() {
        return {
            type: 'object',
            required: ['quiz_id', 'question_type', 'question_text', 'correct_answer'],
            properties: {
                id: { type: 'string', format: 'uuid' },
                quiz_id: { type: 'string', format: 'uuid' },
                question_type: { 
                    type: 'string', 
                    enum: ['multiple_choice', 'true_false', 'short_answer', 'essay', 'matching', 'fill_blank']
                },
                question_text: { type: 'string', minLength: 1 },
                options: { type: ['object', 'null'] },
                correct_answer: { type: 'string', minLength: 1 },
                explanation: { type: ['string', 'null'] },
                marks: { type: 'integer', minimum: 0, default: 1 },
                difficulty: { 
                    type: ['string', 'null'], 
                    enum: ['easy', 'medium', 'hard'] 
                },
                order_index: { type: ['integer', 'null'] }
            }
        };
    }

    static get relationMappings() {
        const Quiz = require('./Quiz');

        return {
            quiz: {
                relation: Model.BelongsToOneRelation,
                modelClass: Quiz,
                join: {
                    from: 'questions.quiz_id',
                    to: 'quizzes.id'
                }
            }
        };
    }

    // Virtual properties
    get isMultipleChoice() {
        return this.question_type === 'multiple_choice';
    }

    get isTrueFalse() {
        return this.question_type === 'true_false';
    }

    get isShortAnswer() {
        return this.question_type === 'short_answer';
    }

    get isEssay() {
        return this.question_type === 'essay';
    }

    get hasOptions() {
        return this.options && Object.keys(this.options).length > 0;
    }

    get optionList() {
        if (!this.options) return [];
        return Object.entries(this.options).map(([key, value]) => ({ key, value }));
    }

    // Methods
    async $beforeInsert() {
        this.created_at = new Date().toISOString();
    }

    // Validation methods
    validateAnswer(answer) {
        if (!answer) return false;

        switch (this.question_type) {
            case 'multiple_choice':
            case 'true_false':
                return answer.toLowerCase() === this.correct_answer.toLowerCase();
            
            case 'short_answer':
                // For short answer, check if the answer contains key terms
                const keyTerms = this.correct_answer.toLowerCase().split(',').map(term => term.trim());
                const userAnswer = answer.toLowerCase();
                return keyTerms.some(term => userAnswer.includes(term));
            
            case 'essay':
                // Essay questions require manual grading, so return null
                return null;
            
            default:
                return false;
        }
    }

    // Static methods
    static findByQuiz(quizId) {
        return this.query()
            .where('quiz_id', quizId)
            .orderBy('order_index')
            .orderBy('created_at');
    }

    static async getQuestionsByQuiz(quizId) {
        return this.query()
            .where('quiz_id', quizId)
            .orderBy('order_index')
            .orderBy('created_at');
    }

    static async countByQuiz(quizId) {
        const result = await this.query()
            .where('quiz_id', quizId)
            .count('* as count')
            .first();
        
        return parseInt(result.count);
    }

    static async getRandomQuestions(quizId, count) {
        return this.query()
            .where('quiz_id', quizId)
            .orderByRaw('RANDOM()')
            .limit(count);
    }

    // AI-generated question methods
    static async generateFromContent(content, questionType = 'multiple_choice', count = 5) {
        // This would integrate with AI service to generate questions
        // For now, return mock generated questions
        const mockQuestions = [];
        
        for (let i = 0; i < count; i++) {
            mockQuestions.push({
                question_type: questionType,
                question_text: `Generated question ${i + 1} based on content: ${content.substring(0, 50)}...`,
                options: {
                    A: 'Option A',
                    B: 'Option B', 
                    C: 'Option C',
                    D: 'Option D'
                },
                correct_answer: 'A',
                explanation: 'This is a generated explanation for the question.',
                marks: 1,
                difficulty: 'medium'
            });
        }
        
        return mockQuestions;
    }
}

module.exports = Question;