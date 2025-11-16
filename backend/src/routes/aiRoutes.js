const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/aiController');

// AI chat routes
router.post('/chat', chatValidation, chat);
router.post('/summarize', summarizeValidation, summarize);
router.post('/generate-quiz', generateQuizValidation, generateQuiz);
router.post('/explain', explainValidation, explain);
router.post('/grade-essay', gradeEssay);
router.post('/study-recommendations', getStudyRecommendations);

// Chat history routes
router.get('/chat/history', getChatHistory);
router.delete('/chat/history', clearChatHistory);

module.exports = router;