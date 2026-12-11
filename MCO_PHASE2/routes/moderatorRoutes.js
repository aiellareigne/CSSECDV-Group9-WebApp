const express = require("express");
const router = express.Router();

const moderatorController = require("../controllers/moderatorController");
const { isAuthenticated } = require("../middleware/authentication");
const { requireRole } = require("../middleware/authorization");

// Protect all Moderator routes (Moderators and Admins)
router.use(
    "/mod",
    isAuthenticated,
    requireRole("Moderator", "Admin")
);

// Moderator dashboard
router.get(
    "/mod",
    moderatorController.showDashboard
);

// Remove post in assigned community
router.post(
    "/mod/posts/:id/delete",
    moderatorController.removePost
);

// Ban or unban a Student account
router.post(
    "/mod/students/:id/ban",
    moderatorController.updateStudentBanStatus
);

module.exports = router;