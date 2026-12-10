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

module.exports = router;