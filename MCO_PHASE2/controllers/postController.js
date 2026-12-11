const mongoose = require("mongoose");

const User = require("../models/User");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const Community = require("../models/Community");

const timeFormat = require("../utils/timeFormat");
const buildCommentTree = require("../utils/commentTree");

const {canEditContent, canDeleteContent, canModerateCommunity} = require("../middleware/authorization");
const {saveImage} = require("../services/imageService");
const { logAudit } = require("../services/auditService");

// ==================================================
// SHARED FEED DATA
// ==================================================

const getFeedData = async (sortBy) => {

    const communities = await Community.find().lean();

    const posts = await Post.find()
        .sort(sortBy)
        .populate("user_id", "user_name user_pfp")
        .lean();

    const postIds = posts.map(post => post._id);

    const comments = await Comment.find({
        parent_post_id: { $in: postIds }
    })
        .populate("user_id", "user_name user_pfp")
        .sort({ create_time: -1 })
        .lean();

    const rootComments = buildCommentTree(comments);

    for (const post of posts) {

        post.create_time = timeFormat(post.create_time);

        const cleanCommunityName =
            post.community_name?.replace(/^a\//, "");

        const community = communities.find(
            comm => comm.community_name === cleanCommunityName
        );

        post.community_name = community
            ? community.community_name
            : "Unknown Community";

        post.comments = rootComments.filter(
            comment =>
                String(comment.parent_post_id) ===
                String(post._id)
        );
    }

    return {
        posts,
        communities
    };
};

// ==================================================
// HOMEPAGE
// ==================================================

const showHome = async (req, res) => {

    try {

        const feedData = await getFeedData({
            create_time: -1
        });

        return res.render("main/mainpage", {
            user: req.session.user,
            ...feedData
        });

    } catch (error) {

        console.error(
            "Error fetching homepage:",
            error.name
        );

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to load homepage."
        });
    }
};

// ==================================================
// TRENDING PAGE
// ==================================================

const showTrending = async (req, res) => {

    try {

        const feedData = await getFeedData({
            upvotes: -1
        });

        return res.render("trendingpage", {
            user: req.session.user,
            ...feedData
        });

    } catch (error) {

        console.error(
            "Error fetching trending posts:",
            error.name
        );

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Error fetching trending posts."
        });
    }
};

// ==================================================
// CREATE POST PAGE
// ==================================================

const showCreatePost = async (req, res) => {

    try {

        const communities = await Community.find()
            .lean();

        return res.render("createpostpage", {
            user: req.session.user,
            communities
        });

    } catch (error) {

        console.error(
            "Error loading create post:",
            error.name
        );

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to load create post form."
        });
    }
};

// ==================================================
// CREATE POST
// ==================================================

const createPost = async (req, res) => {

    try {

        const user = req.session.user;

        const communities = await Community.find()
            .lean();

        const {
            community,
            title,
            content
        } = req.body;

        // Return the form with a validation error.

        const invalid = (error) => {

            return res.status(400).render(
                "createpostpage",
                {
                    error,
                    user,
                    communities
                }
            );
        };

        // Validate the post title.

        if (
            typeof title !== "string" ||
            !title.trim()
        ) {
            return invalid(
                "Title of the post cannot be empty."
            );
        }

        // Validate the post content.

        if (
            typeof content !== "string" ||
            !content.trim()
        ) {
            return invalid(
                "Content of the post cannot be empty."
            );
        }

        // Ensure the selected community exists.

        if (
            typeof community !== "string" ||
            !communities.some(
                c => c.community_name === community
            )
        ) {
            return invalid("Invalid community.");
        }

        let attachment = null;

        if (req.files) {

            const file = req.files.attachment;

            if (!file || Object.keys(req.files).length !== 1) {
                return invalid("Invalid image upload.");
            }

            const result = await saveImage(file);

            if (!result.valid) {
                return invalid(result.error);
            }

            attachment = result.path;
        }

        // Create the post using the authenticated user's ID.

        const post = await Post.create({
            user_id: user.userID,
            community_name: community,
            post_title: title.trim(),
            post_content: content.trim(),
            attachment: attachment
        });

        await logAudit({
            req,
            action: "POST_CREATED",
            targetType: "Post",
            targetId: post._id,
            outcome: "SUCCESS",
            details: `Created post "${post.post_title}" in a/${community}`
        });

        return res.redirect(
            `/view-post/${post._id}`
        );

    } catch (error) {

        console.error(
            "Error creating post:",
            error.name
        );

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Error creating post."
        });
    }
};

// ==================================================
// VIEW INDIVIDUAL POST
// ==================================================

const showPost = async (req, res) => {

    try {

        const { id } = req.params;

        // Validate the requested post ID.

        if (!mongoose.isObjectIdOrHexString(id)) {

            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid post ID."
            });
        }

        const user = req.session.user;

        const communities = await Community.find().lean();

        // Retrieve the requested post.

        const post = await Post.findById(id).lean();

        if (!post) {

            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "Post not found."
            });
        }

        const canEditPost = canEditContent(req.authUser, post.user_id);

        const canDeletePost = await canDeleteContent(req.authUser,post.user_id,post.community_name);

        // Retrieve only public author information.

        const post_user = await User.findById(post.user_id).select("user_name user_pfp").lean();

        if (!post_user) {

            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "Post author not found."
            });
        }

        // Retrieve comments and nested replies.

        const comments = await Comment.find({
            parent_post_id: post._id
        })
            .populate("user_id", "user_name user_pfp")
            .sort({ create_time: -1 })
            .lean();

        // Build the nested comment structure.

        const rootComments = buildCommentTree(comments);

        post.comments = rootComments;

        post.create_time = timeFormat(post.create_time);

        post.community_name =
            post.community_name?.replace(/^a\//, "");

        // Check moderation privileges for this community.

        const canModerateComments = await canModerateCommunity(
            req.authUser,
            post.community_name
        );

        // Assign permissions to comments and nested replies.

        const assignCommentPermissions = (commentList) => {

            for (const comment of commentList) {

                const ownerId =
                    comment.user_id?._id || comment.user_id;

                comment.canEdit = canEditContent(
                    req.authUser,
                    ownerId
                );

                comment.canDelete =
                    comment.canEdit || canModerateComments;

                if (Array.isArray(comment.comments)) {

                    assignCommentPermissions(comment.comments);
                }
            }
        };

        assignCommentPermissions(rootComments);
        return res.render("viewpostpage", {
            user,
            post,
            post_user,
            comments: rootComments,
            communities,
            canEditPost,
            canDeletePost
        });

    } catch (error) {

        console.error(
            "Error fetching post:",
            error.name
        );

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Server error."
        });
    }
};

// ==================================================
// POST LINK COMPATIBILITY
// ==================================================

const redirectPost = (req, res) => {

    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {

        return res.status(400).render("error", {
            statusCode: 400,
            title: "Bad Request",
            message: "Invalid post ID."
        });
    }

    return res.redirect(`/view-post/${id}`);
};

// ==================================================
// SHOW EDIT POST PAGE
// ==================================================

const showEditPost = async (req, res) => {

    try {

        const { id } = req.params;

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid post ID."
            });
        }

        const post = await Post.findById(id).lean();

        if (!post) {
            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "Post not found."
            });
        }

        if (!canEditContent(req.authUser, post.user_id)) {
            await logAudit({
                req,
                action: "POST_EDIT_BLOCKED",
                targetType: "Post",
                targetId: id,
                outcome: "BLOCKED",
                details: "Attempted to open edit page for another user's post."
            });

            return res.status(403).render("error", {
                statusCode: 403,
                title: "Access Denied",
                message: "You cannot edit another user's post."
            });
        }

        return res.render("editpostpage", {
            user: req.session.user,
            post
        });

    } catch (error) {

        console.error(
            "Post retrieval failed:",
            error.name
        );

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to retrieve post."
        });
    }
};

// ==================================================
// UPDATE POST
// ==================================================

const updatePost = async (req, res) => {

    try {

        const { id } = req.params;

        const {
            post_title,
            post_content
        } = req.body || {};

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid post ID."
            });
        }

        const post = await Post.findById(id);

        if (!post) {
            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "Post not found."
            });
        }

        // Verify ownership.

        if (!canEditContent(req.authUser, post.user_id)) {
            await logAudit({
                req,
                action: "POST_EDIT_BLOCKED",
                targetType: "Post",
                targetId: id,
                outcome: "BLOCKED",
                details: "Attempted to update another user's post."
            });

            return res.status(403).render("error", {
                statusCode: 403,
                title: "Access Denied",
                message: "You cannot edit another user's post."
            });
        }

        // Validate title.

        if (
            typeof post_title !== "string" ||
            !post_title.trim() ||
            post_title.length > 150
        ) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Post title must contain 1–150 characters."
            });
        }

        // Validate content.

        if (
            typeof post_content !== "string" ||
            !post_content.trim() ||
            post_content.length > 10000
        ) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Post content must contain 1–10000 characters."
            });
        }

        // Update only permitted fields.

        const result = await Post.updateOne(
            {
                _id: id,
                user_id: req.authUser._id
            },
            {
                $set: {
                    post_title: post_title.trim(),
                    post_content: post_content.trim(),
                    edited: true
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
                message: "Post is no longer available for editing."
            });
        }

        await logAudit({
            req,
            action: "POST_UPDATED",
            targetType: "Post",
            targetId: id,
            outcome: "SUCCESS",
            details: `Updated post "${post_title.trim()}"`
        });

        return res.redirect(`/view-post/${id}`);

    } catch (error) {

        console.error(
            "Post update failed:",
            error.name
        );

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to update post."
        });
    }
};

// ==================================================
// DELETE POST
// ==================================================

const deletePost = async (req, res) => {

    try {

        const { id } = req.params;

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid post ID."
            });
        }

        const post = await Post.findById(id).lean();

        if (!post) {
            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "Post not found."
            });
        }

        const allowed = await canDeleteContent(
            req.authUser,
            post.user_id,
            post.community_name
        );

        if (!allowed) {
            await logAudit({
                req,
                action: "POST_DELETE_BLOCKED",
                targetType: "Post",
                targetId: id,
                outcome: "BLOCKED",
                details: `Unauthorized delete attempt on post in a/${post.community_name}`
            });

            return res.status(403).render("error", {
                statusCode: 403,
                title: "Access Denied",
                message: "You do not have permission to delete this post."
            });
        }

        // Delete the post using its checked attributes.

        const result = await Post.deleteOne({
            _id: id,
            user_id: post.user_id,
            community_name: post.community_name
        });

        if (result.deletedCount !== 1) {
            return res.status(409).render("error", {
                statusCode: 409,
                title: "Conflict",
                message: "Post is no longer available."
            });
        }

        // Delete comments associated with the post.

        await Comment.deleteMany({
            parent_post_id: id
        });

        await logAudit({
            req,
            action: "POST_DELETED",
            targetType: "Post",
            targetId: id,
            outcome: "SUCCESS",
            details: `Deleted post "${post.post_title}" from a/${post.community_name}`
        });

        return res.redirect("/");

    } catch (error) {

        console.error(
            "Post deletion failed:",
            error.name
        );

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to delete post."
        });
    }
};

module.exports = {
    showHome,
    showTrending,
    showCreatePost,
    createPost,
    showPost,
    redirectPost,
    showEditPost,
    updatePost,
    deletePost
};