// Export all models for easy importing
const User = require('./User');
const Course = require('./Course');
const Enrollment = require('./Enrollment');
const Quiz = require('./Quiz');
const Question = require('./Question');
const QuizAttempt = require('./QuizAttempt');
const CourseMaterial = require('./CourseMaterial');
const Assignment = require('./Assignment');
const Submission = require('./Submission');
const Achievement = require('./Achievement');
const UserAchievement = require('./UserAchievement');
const Notification = require('./Notification');
const ChatMessage = require('./ChatMessage');

module.exports = {
    User,
    Course,
    Enrollment,
    Quiz,
    Question,
    QuizAttempt,
    CourseMaterial,
    Assignment,
    Submission,
    Achievement,
    UserAchievement,
    Notification,
    ChatMessage
};