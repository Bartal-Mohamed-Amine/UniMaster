const express = require('express');
const router = express.Router();

// For now, user routes are handled by auth controller
// This file can be extended with additional user-specific endpoints

router.get('/dashboard', (req, res) => {
    res.json({ message: 'User dashboard endpoint - to be implemented' });
});

router.get('/notifications', (req, res) => {
    res.json({ message: 'User notifications endpoint - to be implemented' });
});

router.put('/notifications/:id/read', (req, res) => {
    res.json({ message: 'Mark notification as read endpoint - to be implemented' });
});

module.exports = router;