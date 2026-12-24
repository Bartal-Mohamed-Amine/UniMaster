const express = require('express');
const router = express.Router();
const { User, Notification } = require('../models');
const { asyncHandler } = require('../middleware/errorMiddleware');

router.get('/dashboard', asyncHandler(async (req, res) => {
    const [dashboard, unread] = await Promise.all([
        User.getDashboardStats(req.user.id),
        Notification.getUnreadCount(req.user.id)
    ]);
    res.json({ dashboard: { ...dashboard, unreadNotifications: unread } });
}));

router.get('/notifications', asyncHandler(async (req, res) => {
    const notifications = await Notification.query()
        .where('user_id', req.user.id)
        .orderBy('created_at', 'desc')
        .limit(50);
    res.json({ notifications });
}));

router.put('/notifications/:id/read', asyncHandler(async (req, res) => {
    const updated = await Notification.markAsRead(req.params.id, req.user.id);
    if (!updated) {
        return res.status(404).json({ error: 'Not found', message: 'Notification not found' });
    }
    res.json({ message: 'Notification marked as read' });
}));

module.exports = router;
