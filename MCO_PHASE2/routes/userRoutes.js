const express = require("express");

const router = express.Router();

const userController = require(
    "../controllers/userController"
);

const {
    isAuthenticated
} = require("../middleware/authentication");

// View own profile
router.get(
    "/profile",
    isAuthenticated,
    userController.showProfile
);

// Edit own profile
router.get(
    "/profile/edit",
    isAuthenticated,
    userController.showEditProfile
);

// Update own profile
router.post(
    "/profile/update",
    isAuthenticated,
    userController.updateProfile
);

// View another user's profile
router.get(
    "/profile/:id",
    isAuthenticated,
    userController.showUserProfile
);

module.exports = router;