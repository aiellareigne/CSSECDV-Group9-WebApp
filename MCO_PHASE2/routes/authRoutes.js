const express = require("express");
const { rateLimit } = require("express-rate-limit");

const router = express.Router();

const authController = require(
    "../controllers/authController"
);

const {
    isAuthenticated
} = require("../middleware/authentication");

// Login rate limiting

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,

    skipSuccessfulRequests: true,

    handler: (req, res) => {
        return res.status(429).render("loginpage", {
            error: "Too many login attempts. Please try again later."
        });
    }
});

// Login

router.get("/login", authController.showLogin);

router.post(
    "/login",
    loginLimiter,
    authController.login
);

// Registration

router.get("/register", authController.showRegister);

router.post("/register", authController.register);

// Logout

router.post(
    "/logout",
    isAuthenticated,
    authController.logout
);

module.exports = router;