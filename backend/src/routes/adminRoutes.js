const express = require('express');
const router = express.Router();
const {
    getSystemAnalytics,
    getAllUsers,
    getUser,
    updateUser,
    deleteUser,
    getSystemHealth,
    bulkDeleteUsers,
    bulkCreateUsers
} = require('../controllers/adminController');

// System management
router.get('/analytics', getSystemAnalytics);
router.get('/health', getSystemHealth);

// User management
router.get('/users', getAllUsers);
router.get('/users/:id', getUser);
router.put('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

// Bulk operations
router.post('/users/bulk-delete', bulkDeleteUsers);
router.post('/users/bulk-create', bulkCreateUsers);

module.exports = router;