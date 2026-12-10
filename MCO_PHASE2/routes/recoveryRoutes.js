const express = require("express");
const { rateLimit } = require("express-rate-limit");

const router = express.Router();

const recoveryController = require(
    "../controllers/recoveryController"
);

const {
    isAuthenticated
} = require("../middleware/authentication");

// RATE LIMITERS
const recoverySettingsLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    message: "Too many attempts. Please try again later."
});

const forgotPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    message: "Too many recovery requests. Please try again later."
});

const resetPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    message: "Too many reset attempts. Please try again later."
});

// PROTECTED ROUTES
router.get(
    "/security-question",
    isAuthenticated,
    recoveryController.showSecurityQuestion
);

router.post(
    "/security-question",
    isAuthenticated,
    recoverySettingsLimiter,
    recoveryController.updateSecurityQuestion
);

// PUBLIC RECOVERY ROUTES
router.get(
    "/forgot-password",
    recoveryController.showForgotPassword
);

router.post(
    "/forgot-password",
    forgotPasswordLimiter,
    recoveryController.getSecurityQuestion
);

router.post(
    "/reset-password",
    resetPasswordLimiter,
    recoveryController.resetPassword
);

module.exports = router;