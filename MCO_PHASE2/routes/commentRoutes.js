const express = require("express");

const router = express.Router();

const commentController = require(
    "../controllers/commentController"
);

const {
    isAuthenticated
} = require("../middleware/authentication");

// Submit comment or nested reply

router.post(
    ["/submit-comment", "/comment"],
    isAuthenticated,
    commentController.createComment
);

// Display Edit Comment page.

router.get(
    "/comment/:id/edit",
    isAuthenticated,
    commentController.showEditComment
);

// Update comment.

router.post(
    "/comment/:id/edit",
    isAuthenticated,
    commentController.updateComment
);

// Delete comment.

router.post(
    "/comment/:id/delete",
    isAuthenticated,
    commentController.deleteComment
);

module.exports = router;