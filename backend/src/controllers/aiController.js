const { ChatMessage } = require('../models');
const { asyncHandler } = require('../middleware/errorMiddleware');
const { body, validationResult } = require('express-validator');
const aiService = require('../services/aiService');

// Validation rules
const chatValidation = [
    body('message').trim().isLength({ min: 1 }).withMessage('Message is required'),
    body('context').optional().trim().isLength({ min: 1 })
];

const summarizeValidation = [
    body('content').trim().isLength({ min: 10 }).withMessage('Content to summarize is required'),
    body('max_length').optional().isInt({ min: 50, max: 1000 }).withMessage('Max length must be between 50 and 1000 characters')
];

const generateQuizValidation = [
    body('content').trim().isLength({ min: 100 }).withMessage('Content for quiz generation is required'),
    body('question_count').optional().isInt({ min: 1, max: 20 }).withMessage('Question count must be between 1 and 20'),
    body('question_type').optional().isIn(['multiple_choice', 'true_false', 'short_answer', 'mixed']).withMessage('Invalid question type'),
    body('difficulty').optional().isIn(['easy', 'medium', 'hard', 'mixed']).withMessage('Invalid difficulty level')
];

const explainValidation = [
    body('topic').trim().isLength({ min: 3 }).withMessage('Topic to explain is required'),
    body('level').optional().isIn(['basic', 'intermediate', 'advanced']).withMessage('Invalid explanation level')
];

// Chat with AI assistant
const chat = asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors.array()
        });
    }

    const { message, context } = req.body;

    try {
        // Get AI response
        const aiResponse = await aiService.generateResponse(message, context, req.user);

        // Save chat message
        await ChatMessage.query().insert({
            user_id: req.user.id,
            message_type: 'user',
            message_text: message,
            context: context || null
        });

        // Save AI response
        await ChatMessage.query().insert({
            user_id: req.user.id,
            message_type: 'ai',
            message_text: aiResponse.text,
            context: JSON.stringify(aiResponse.metadata)
        });

        res.json({
            response: aiResponse.text,
            metadata: aiResponse.metadata
        });
    } catch (error) {
        if (error.statusCode === 503) throw error;
        console.error('AI Chat Error:', error);
        res.status(500).json({
            error: 'AI service error',
            message: 'Failed to generate AI response'
        });
    }
});

// Summarize content
const summarize = asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors.array()
        });
    }

    const { content, max_length = 300 } = req.body;

    try {
        const summary = await aiService.summarizeContent(content, max_length);
        
        res.json({
            summary: summary.text,
            original_length: content.length,
            summary_length: summary.text.length,
            key_points: summary.keyPoints
        });
    } catch (error) {
        if (error.statusCode === 503) throw error;
        console.error('AI Summarize Error:', error);
        res.status(500).json({
            error: 'AI service error',
            message: 'Failed to summarize content'
        });
    }
});

// Generate quiz from content
const generateQuiz = asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors.array()
        });
    }

    const { 
        content, 
        question_count = 5, 
        question_type = 'multiple_choice', 
        difficulty = 'medium' 
    } = req.body;

    try {
        const quizData = await aiService.generateQuiz(content, {
            questionCount: question_count,
            questionType: question_type,
            difficulty: difficulty
        });

        res.json({
            quiz: quizData.questions,
            metadata: {
                total_questions: quizData.questions.length,
                question_type: question_type,
                difficulty: difficulty,
                estimated_time: quizData.estimatedTime
            }
        });
    } catch (error) {
        if (error.statusCode === 503) throw error;
        console.error('AI Quiz Generation Error:', error);
        res.status(500).json({
            error: 'AI service error',
            message: 'Failed to generate quiz'
        });
    }
});

// Explain topic
const explain = asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors.array()
        });
    }

    const { topic, level = 'intermediate' } = req.body;

    try {
        const explanation = await aiService.explainTopic(topic, level);
        
        res.json({
            explanation: explanation.text,
            examples: explanation.examples,
            related_topics: explanation.relatedTopics,
            difficulty_level: level
        });
    } catch (error) {
        if (error.statusCode === 503) throw error;
        console.error('AI Explain Error:', error);
        res.status(500).json({
            error: 'AI service error',
            message: 'Failed to generate explanation'
        });
    }
});

// Get AI chat history
const getChatHistory = asyncHandler(async (req, res) => {
    const { limit = 20, offset = 0 } = req.query;
    
    const history = await ChatMessage.query()
        .where('user_id', req.user.id)
        .orderBy('created_at', 'desc')
        .limit(parseInt(limit))
        .offset(parseInt(offset));

    res.json({
        history,
        pagination: {
            limit: parseInt(limit),
            offset: parseInt(offset)
        }
    });
});

// Clear chat history
const clearChatHistory = asyncHandler(async (req, res) => {
    await ChatMessage.query()
        .where('user_id', req.user.id)
        .delete();

    res.json({
        message: 'Chat history cleared successfully'
    });
});

// Grade essay
const gradeEssay = asyncHandler(async (req, res) => {
    const { essay, rubric, max_score = 100 } = req.body;

    if (!essay || essay.trim().length < 50) {
        return res.status(400).json({
            error: 'Bad request',
            message: 'Essay must be at least 50 characters long'
        });
    }

    try {
        const grading = await aiService.gradeEssay(essay, rubric, max_score);
        
        res.json({
            score: grading.score,
            feedback: grading.feedback,
            criteria: grading.criteria,
            suggestions: grading.suggestions
        });
    } catch (error) {
        if (error.statusCode === 503) throw error;
        console.error('AI Essay Grading Error:', error);
        res.status(500).json({
            error: 'AI service error',
            message: 'Failed to grade essay'
        });
    }
});

// Get study recommendations
const getStudyRecommendations = asyncHandler(async (req, res) => {
    const { subject, topics, current_level, target_level, time_available } = req.body;

    try {
        const recommendations = await aiService.getStudyRecommendations({
            subject,
            topics,
            currentLevel: current_level,
            targetLevel: target_level,
            timeAvailable: time_available,
            user: req.user
        });

        res.json({
            recommendations: recommendations.studyPlan,
            estimated_duration: recommendations.estimatedDuration,
            difficulty_progression: recommendations.difficultyProgression,
            resources: recommendations.resources
        });
    } catch (error) {
        if (error.statusCode === 503) throw error;
        console.error('AI Study Recommendations Error:', error);
        res.status(500).json({
            error: 'AI service error',
            message: 'Failed to generate study recommendations'
        });
    }
});

module.exports = {
    chat,
    summarize,
    generateQuiz,
    explain,
    getChatHistory,
    clearChatHistory,
    gradeEssay,
    getStudyRecommendations,
    chatValidation,
    summarizeValidation,
    generateQuizValidation,
    explainValidation
};