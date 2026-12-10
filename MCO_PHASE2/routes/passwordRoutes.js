const express = require("express");

const router = express.Router();

const passwordController = require(
    "../controllers/passwordController"
);

const {
    isAuthenticated
} = require("../middleware/authentication");

// Show password change page

router.get(
    "/change-password",
    isAuthenticated,
    passwordController.showChangePassword
);

// Process password change

router.post(
    "/change-password",
    isAuthenticated,
    passwordController.changePassword
);

module.exports = router;