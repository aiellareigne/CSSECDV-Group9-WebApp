const mongoose = require("mongoose");

const Post = require("../models/Post");
const Comment = require("../models/Comment");

const {canEditContent, canDeleteContent} = require("../middleware/authorization");
const { logAudit } = require("../services/auditService");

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
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid reference ID."
            });
        }

        // Validate comment content.

        if (
            typeof content !== "string" ||
            !content.trim() ||
            content.length > 2000
        ) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid comment content."
            });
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
                return res.status(404).render("error", {
                    statusCode: 404,
                    title: "Not Found",
                    message: "Parent resource not found."
                });
            }

            parentPostId = refComment.parent_post_id;
            parentCommentId = refComment._id;

            // Verify that the original post exists.

            if (!parentPostId) {
                return res.status(404).render("error", {
                    statusCode: 404,
                    title: "Not Found",
                    message: "Parent post not found."
                });
            }

            const parentExists = await Post.exists({
                _id: parentPostId
            });

            if (!parentExists) {
                return res.status(404).render("error", {
                    statusCode: 404,
                    title: "Not Found",
                    message: "Parent post not found."
                });
            }
        }

        // Create the comment using the authenticated user ID.

        const createdComment = await Comment.create({
            user_id: user.userID,
            parent_post_id: parentPostId,
            parent_comment_id: parentCommentId,
            comment_content: content.trim()
        });

        await logAudit({
            req,
            action: "COMMENT_CREATED",
            targetType: "Comment",
            targetId: createdComment._id,
            outcome: "SUCCESS",
            details: `Added comment on post ${parentPostId}`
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

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Error posting comment."
        });
    }
};

// ==================================================
// SHOW EDIT COMMENT PAGE
// ==================================================

const showEditComment = async (req, res) => {

    try {

        const { id } = req.params;

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid comment ID."
            });
        }

        const comment = await Comment.findById(id).lean();

        if (!comment) {
            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "Comment not found."
            });
        }

        if (!canEditContent(req.authUser, comment.user_id)) {
            await logAudit({
                req,
                action: "COMMENT_EDIT_BLOCKED",
                targetType: "Comment",
                targetId: id,
                outcome: "BLOCKED",
                details: "Attempted to open edit page for another user's comment."
            });

            return res.status(403).render("error", {
                statusCode: 403,
                title: "Access Denied",
                message: "You cannot edit another user's comment."
            });
        }

        return res.render("editcommentpage", {
            user: req.session.user,
            comment
        });

    } catch (error) {

        console.error("Comment retrieval failed:", error.name);

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to retrieve comment."
        });
    }
};

// ==================================================
// UPDATE COMMENT
// ==================================================

const updateComment = async (req, res) => {

    try {

        const { id } = req.params;
        const { comment_content } = req.body || {};

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid comment ID."
            });
        }

        const comment = await Comment.findById(id);

        if (!comment) {
            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "Comment not found."
            });
        }

        if (!canEditContent(req.authUser, comment.user_id)) {
            await logAudit({
                req,
                action: "COMMENT_EDIT_BLOCKED",
                targetType: "Comment",
                targetId: id,
                outcome: "BLOCKED",
                details: "Attempted to update another user's comment."
            });

            return res.status(403).render("error", {
                statusCode: 403,
                title: "Access Denied",
                message: "You cannot edit another user's comment."
            });
        }

        if (
            typeof comment_content !== "string" ||
            !comment_content.trim() ||
            comment_content.length > 2000
        ) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Comment must contain 1–2000 characters."
            });
        }

        const result = await Comment.updateOne(
            {
                _id: id,
                user_id: req.authUser._id
            },
            {
                $set: {
                    comment_content: comment_content.trim()
                }
            },
            {
                runValidators: true
            }
        );

        if (result.matchedCount !== 1) {
            return res.status(409).render("error", {
                statusCode: 409,
                title: "Conflict",
                message: "Comment is no longer available."
            });
        }

        await logAudit({
            req,
            action: "COMMENT_UPDATED",
            targetType: "Comment",
            targetId: id,
            outcome: "SUCCESS",
            details: `Updated comment on post ${comment.parent_post_id}`
        });

        return res.redirect(
            `/view-post/${comment.parent_post_id}`
        );

    } catch (error) {

        console.error("Comment update failed:", error.name);

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to update comment."
        });
    }
};

// ==================================================
// DELETE COMMENT
// ==================================================

const deleteComment = async (req, res) => {

    try {

        const { id } = req.params;

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid comment ID."
            });
        }

        const comment = await Comment.findById(id).lean();

        if (!comment) {
            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "Comment not found."
            });
        }

        const post = await Post.findById(
            comment.parent_post_id
        ).lean();

        if (!post) {
            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "Parent post not found."
            });
        }

        const allowed = await canDeleteContent(
            req.authUser,
            comment.user_id,
            post.community_name
        );

        if (!allowed) {
            await logAudit({
                req,
                action: "COMMENT_DELETE_BLOCKED",
                targetType: "Comment",
                targetId: id,
                outcome: "BLOCKED",
                details: `Unauthorized delete attempt on comment in a/${post.community_name}`
            });

            return res.status(403).render("error", {
                statusCode: 403,
                title: "Access Denied",
                message: "You do not have permission to delete this comment."
            });
        }

        // Preserve replies by moving them to the
        // deleted comment's parent.

        await Comment.updateMany(
            {
                parent_comment_id: comment._id,
                parent_post_id: post._id
            },
            {
                $set: {
                    parent_comment_id:
                        comment.parent_comment_id || null
                }
            }
        );

        const result = await Comment.deleteOne({
            _id: comment._id,
            user_id: comment.user_id,
            parent_post_id: post._id
        });

        if (result.deletedCount !== 1) {
            return res.status(409).render("error", {
                statusCode: 409,
                title: "Conflict",
                message: "Comment is no longer available."
            });
        }

        await logAudit({
            req,
            action: "COMMENT_DELETED",
            targetType: "Comment",
            targetId: comment._id,
            outcome: "SUCCESS",
            details: `Deleted comment on post ${post._id} in a/${post.community_name}`
        });

        return res.redirect(`/view-post/${post._id}`);

    } catch (error) {

        console.error("Comment deletion failed:", error.name);

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to delete comment."
        });
    }
};

module.exports = {
    createComment,
    showEditComment,
    updateComment,
    deleteComment
};