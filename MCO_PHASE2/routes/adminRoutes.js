const express = require("express");

const router = express.Router();

const adminController = require(
    "../controllers/adminController"
);

const {
    isAuthenticated
} = require("../middleware/authentication");

const {
    requireRole
} = require("../middleware/authorization");

// Protect all routes in the Admin router.

router.use(
    "/admin",
    isAuthenticated,
    requireRole("Admin")
);

// Admin dashboard.

router.get(
    "/admin/users",
    adminController.showDashboard
);

// Create Admin or Moderator account.

router.get(
    "/admin/users/create",
    adminController.showCreateUser
);

router.post(
    "/admin/users/create",
    adminController.createUser
);

// Edit user role and communities.

router.get(
    "/admin/users/:id/edit",
    adminController.showEditUser
);

router.post(
    "/admin/users/:id/edit",
    adminController.updateUser
);

// Ban or unban account.

router.post(
    "/admin/users/:id/ban",
    adminController.updateBanStatus
);

// Read-Only Audit Log Viewer.

router.get(
    "/admin/logs",
    adminController.showAuditLogs
);

module.exports = router;