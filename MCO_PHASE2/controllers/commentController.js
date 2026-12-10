const mongoose = require("mongoose");

const Post = require("../models/Post");
const Comment = require("../models/Comment");

// ==================================================
// SUBMIT COMMENT AND NESTED REPLIES
// ==================================================

const createComment = async (req, res) => {
    try {
        const user = req.session.user;

        // Support existing Handlebars form fields.

        const refId =
            req.body.ref_id ??
            req.body.reference_id ??
            req.body.parent_id;

        const content =
            req.body.content ??
            req.body.textbox;

        // Validate the reference ID.

        if (
            typeof refId !== "string" ||
            !mongoose.isObjectIdOrHexString(refId)
        ) {
            return res.status(400).send(
                "Invalid reference ID."
            );
        }

        // Validate comment content.

        if (
            typeof content !== "string" ||
            !content.trim() ||
            content.length > 2000
        ) {
            return res.status(400).send(
                "Invalid comment content."
            );
        }

        let parentPostId;
        let parentCommentId = null;

        // Check whether the reference is a post.

        const refPost = await Post.findById(refId)
            .lean();

        if (refPost) {

            parentPostId = refPost._id;

        } else {

            // Check whether the reference is a comment.

            const refComment = await Comment.findById(refId)
                .lean();

            if (!refComment) {
                return res.status(404).send(
                    "Parent resource not found."
                );
            }

            parentPostId = refComment.parent_post_id;
            parentCommentId = refComment._id;

            // Verify that the original post exists.

            if (!parentPostId) {
                return res.status(404).send(
                    "Parent post not found."
                );
            }

            const parentExists = await Post.exists({
                _id: parentPostId
            });

            if (!parentExists) {
                return res.status(404).send(
                    "Parent post not found."
                );
            }
        }

        // Create the comment using the authenticated user ID.

        await Comment.create({
            user_id: user.userID,
            parent_post_id: parentPostId,
            parent_comment_id: parentCommentId,
            comment_content: content.trim()
        });

        // Redirect to the original post.

        return res.redirect(
            `/view-post/${parentPostId}`
        );

    } catch (error) {

        console.error(
            "Error posting comment:",
            error.name
        );

        return res.status(500).send(
            "Error posting comment."
        );
    }
};

// ==================================================
// EXPORT CONTROLLER FUNCTIONS
// ==================================================

module.exports = {
    createComment
};