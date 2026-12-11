const express = require("express");

const router = express.Router();

const postController = require(
    "../controllers/postController"
);

const {
    isAuthenticated
} = require("../middleware/authentication");

// Homepage
router.get(
    "/",
    isAuthenticated,
    postController.showHome
);

// Trending page
router.get(
    "/trending",
    isAuthenticated,
    postController.showTrending
);

// Create post page
router.get(
    "/create-post",
    isAuthenticated,
    postController.showCreatePost
);

// Submit new post
router.post(
    "/submit-post",
    isAuthenticated,
    postController.createPost
);

// View individual post
router.get(
    "/view-post/:id",
    isAuthenticated,
    postController.showPost
);

// Post link compatibility
router.get(
    "/post/:id",
    isAuthenticated,
    postController.redirectPost
);

// Display Edit Post page.
router.get(
    "/post/:id/edit",
    isAuthenticated,
    postController.showEditPost
);

// Update post.
router.post(
    "/post/:id/edit",
    isAuthenticated,
    postController.updatePost
);

// Delete post.
router.post(
    "/post/:id/delete",
    isAuthenticated,
    postController.deletePost
);

module.exports = router;