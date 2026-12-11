const express = require("express");

const router = express.Router();

const {
    isAuthenticated
} = require("../middleware/authentication");

const {
    requireRole
} = require("../middleware/authorization");

// Admin-only test.

router.get(
    "/test/admin",
    isAuthenticated,
    requireRole("Admin"),
    (req, res) => {
        return res.send("Admin access granted.");
    }
);

// Moderator and Admin test.

router.get(
    "/test/moderator",
    isAuthenticated,
    requireRole("Admin", "Moderator"),
    (req, res) => {
        return res.send("Moderation access granted.");
    }
);

// All authenticated users.

router.get(
    "/test/authenticated",
    isAuthenticated,
    (req, res) => {
        return res.send("Authenticated access granted.");
    }
);

module.exports = router;

/* TEST ENDPOOINTS
localhost:3000/test/admin
localhost:3000/test/moderator
localhost:3000/test/authenticated
*/