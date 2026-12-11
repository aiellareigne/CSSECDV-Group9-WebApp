const mongoose = require("mongoose");
const User = require("../models/User");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const Community = require("../models/Community");
const timeFormat = require("../utils/timeFormat");
const { canModerateCommunity } = require("../middleware/authorization");
const { logAudit } = require("../services/auditService");

// Helper: resolve community names assigned to the current Moderator (or all if Admin)
const getScopedCommunityNames = async (authUser) => {
    if (authUser.role === "Admin") {
        const allCommunities = await Community.find()
            .select("community_name")
            .lean();
        return allCommunities.map(c => c.community_name.replace(/^a\//, ""));
    }

    const managedIds = authUser.managedCommunities || [];
    if (managedIds.length === 0) {
        return [];
    }

    const communities = await Community.find({
        _id: { $in: managedIds }
    })
        .select("community_name")
        .lean();

    return communities.map(c => c.community_name.replace(/^a\//, ""));
};

// ==================================================
// SHOW MODERATOR DASHBOARD
// ==================================================

const showDashboard = async (req, res) => {
    try {
        const scopedNames = await getScopedCommunityNames(req.authUser);

        // Match both "Name" and legacy "a/Name" community formats
        const communityVariants = scopedNames.flatMap(name => [name, `a/${name}`]);

        const posts = scopedNames.length > 0
            ? await Post.find({
                community_name: { $in: communityVariants }
            })
                .populate("user_id", "user_name email role isBanned")
                .sort({ create_time: -1 })
                .lean()
            : [];

        const formattedPosts = posts.map(post => ({
            ...post,
            community_name: post.community_name.replace(/^a\//, ""),
            formattedTime: timeFormat(post.create_time)
        }));

        // Retrieve Student accounts only (Moderators cannot ban Admins or other Moderators)
        const students = await User.find({ role: "Student" })
            .select("user_name email isBanned date_join")
            .sort({ user_name: 1 })
            .lean();

        return res.render("moddashboard", {
            user: req.session.user,
            scopedCommunities: scopedNames,
            posts: formattedPosts,
            students,
            statusMessage: req.query.msg || null
        });
    } catch (error) {
        console.error("Moderator dashboard failed:", error.name);
        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to load Moderator dashboard."
        });
    }
};

// ==================================================
// REMOVE POST WITHIN ASSIGNED COMMUNITY
// ==================================================

const removePost = async (req, res) => {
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

        // Enforce community scope check
        const allowed = await canModerateCommunity(
            req.authUser,
            post.community_name
        );

        if (!allowed) {
            await logAudit({
                req,
                action: "MOD_DELETE_POST_BLOCKED",
                targetType: "Post",
                targetId: post._id,
                outcome: "BLOCKED",
                details: `Blocked attempt to remove post in unassigned community a/${post.community_name}`
            });

            return res.status(403).render("error", {
                statusCode: 403,
                title: "Access Denied",
                message: "You can only remove posts within your assigned communities."
            });
        }

        const result = await Post.deleteOne({ _id: id });

        if (result.deletedCount === 1) {
            await Comment.deleteMany({ parent_post_id: id });

            await logAudit({
                req,
                action: "MOD_DELETED_POST",
                targetType: "Post",
                targetId: post._id,
                outcome: "SUCCESS",
                details: `Removed post "${post.post_title}" in a/${post.community_name}`
            });
        }

        return res.redirect("/mod?msg=Post+removed+successfully.");
    } catch (error) {
        console.error("Moderator post removal failed:", error.name);
        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to remove post."
        });
    }
};

// ==================================================
// BAN OR UNBAN STUDENT ACCOUNT
// ==================================================

const updateStudentBanStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { isBanned } = req.body || {};

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid user ID."
            });
        }

        if (!["true", "false"].includes(isBanned)) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid ban status."
            });
        }

        const targetUser = await User.findById(id)
            .select("user_name role isBanned")
            .lean();

        if (!targetUser) {
            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "User not found."
            });
        }

        // Prevent Moderators from banning Admins or other Moderators
        if (targetUser.role !== "Student") {
            await logAudit({
                req,
                action: "MOD_BAN_BLOCKED",
                targetType: "User",
                targetId: targetUser._id,
                outcome: "BLOCKED",
                details: `Moderator attempted to ban non-Student account (${targetUser.user_name}, role: ${targetUser.role})`
            });

            return res.status(403).render("error", {
                statusCode: 403,
                title: "Access Denied",
                message: "Moderators can only ban or unban Student accounts."
            });
        }

        const banFlag = isBanned === "true";

        await User.findByIdAndUpdate(
            id,
            {
                $set: { isBanned: banFlag },
                $inc: { sessionVersion: 1 }
            },
            {
                runValidators: true
            }
        );

        await logAudit({
            req,
            action: banFlag ? "MOD_BANNED_STUDENT" : "MOD_UNBANNED_STUDENT",
            targetType: "User",
            targetId: targetUser._id,
            outcome: "SUCCESS",
            details: `${banFlag ? "Banned" : "Unbanned"} Student account ${targetUser.user_name}`
        });

        return res.redirect(
            `/mod?msg=Student+${encodeURIComponent(targetUser.user_name)}+${banFlag ? "banned" : "unbanned"}.`
        );
    } catch (error) {
        console.error("Moderator student ban failed:", error.name);
        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to update student status."
        });
    }
};

module.exports = {
    showDashboard,
    removePost,
    updateStudentBanStatus
};