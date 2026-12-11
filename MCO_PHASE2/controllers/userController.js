const mongoose = require("mongoose");

const User = require("../models/User");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const Community = require("../models/Community");

const timeFormat = require("../utils/timeFormat");
const buildCommentTree = require("../utils/commentTree");

const {saveImage} = require("../services/imageService");
const { logAudit } = require("../services/auditService");

// ==================================================
// SHARED PROFILE DATA
// ==================================================

const getProfileData = async (userId) => {

    const communities = await Community.find().lean();

    // Retrieve posts belonging to the selected user.

    const posts = await Post.find({
        user_id: userId
    })
        .populate("user_id", "user_name user_pfp")
        .sort({ create_time: -1 })
        .lean();

    const postIds = posts.map(post => post._id);

    // Retrieve comments belonging to the user's posts.

    const postComments = await Comment.find({
        parent_post_id: { $in: postIds }
    })
        .populate("user_id", "user_name user_pfp")
        .sort({ create_time: -1 })
        .lean();

    const rootComments = buildCommentTree(postComments);

    // Attach comments and community information.

    for (const post of posts) {

        post.create_time = timeFormat(post.create_time);

        const cleanCommunityName =
            post.community_name?.replace(/^a\//, "");

        const community = communities.find(
            comm =>
                comm.community_name === cleanCommunityName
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

    // Retrieve comments written by the selected user.

    const userComments = await Comment.find({
        user_id: userId
    })
        .populate("user_id", "user_name user_pfp")
        .populate("parent_post_id", "post_title")
        .sort({ create_time: -1 })
        .lean();

    return {
        communities,
        posts,
        comments: userComments
    };
};

// ==================================================
// VIEW OWN PROFILE
// ==================================================

const formatLoginActivity = (date) => {

    if (!date) {
        return "No previous activity recorded.";
    }

    return new Date(date).toLocaleString("en-PH", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
    });
};

const showProfile = async (req, res) => {

    try {

        const user = req.session.user;

        const profileData = await getProfileData(
            user.userID
        );

        const previousActivity = req.session.loginActivity;

        const loginActivity = previousActivity
            ? {
                lastSuccessfulLogin: formatLoginActivity(
                    previousActivity.lastSuccessfulLogin
                ),

                lastFailedLogin: formatLoginActivity(
                    previousActivity.lastFailedLogin
                )
            }
            : null;

        // Display the notification only once.

        delete req.session.loginActivity;

        return res.render("viewprofilepage", {
            user,
            currentUser: user,
            isOwnProfile: true,
            isAdmin: req.authUser.role === "Admin",
            ...profileData,
            loginActivity
        });

    } catch (error) {

        console.error(
            "Error fetching profile:",
            error.name
        );

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to load profile."
        });
    }
};

// ==================================================
// VIEW ANOTHER USER'S PROFILE
// ==================================================

const showUserProfile = async (req, res) => {

    try {

        const { id } = req.params;

        const currentUser = req.session.user;

        // Validate the requested user ID.

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid user ID."
            });
        }

        // Redirect users viewing their own profile.

        if (
            String(currentUser.userID).toLowerCase() ===
            id.toLowerCase()
        ) {
            return res.redirect("/profile");
        }

        // Retrieve public profile information only.

        const profileUser = await User.findById(id)
            .select(
                "user_name user_pfp user_desc date_join"
            )
            .lean();

        if (!profileUser) {
            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "User not found."
            });
        }

        const profileData = await getProfileData(id);

        return res.render("viewprofilepage", {
            user: profileUser,
            currentUser,
            isOwnProfile: false,
            ...profileData
        });

    } catch (error) {

        console.error(
            "Error fetching user profile:",
            error.name
        );

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Error fetching user profile."
        });
    }
};

// ==================================================
// SHOW EDIT PROFILE PAGE
// ==================================================

const showEditProfile = async (req, res) => {

    try {

        const communities = await Community.find()
            .lean();

        return res.render("editprofilepage", {
            user: req.session.user,
            communities
        });

    } catch (error) {

        console.error(
            "Error loading profile editor:",
            error.name
        );

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to load profile editor."
        });
    }
};

// ==================================================
// UPDATE PROFILE
// ==================================================

const updateProfile = async (req, res) => {

    try {

        if (!req.session.user) {
            return res.status(401).render("error", {
                statusCode: 401,
                title: "Authentication Required",
                message: "Please log in to update your profile."
            });
        }

        // Use the authenticated user's ID.

        const userId = req.session.user.userID;

        const { user_name, user_desc } = req.body || {};

        // Validate username.

        if (
            typeof user_name !== "string" ||
            !user_name.trim() ||
            user_name.length > 50
        ) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Username must contain 1–50 characters."
            });
        }

        // Validate profile description.

        if (
            typeof user_desc !== "string" ||
            user_desc.length > 500
        ) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid profile description."
            });
        }

        // Only allow permitted profile fields.

        const updates = {
            user_name: user_name.trim(),
            user_desc: user_desc.trim()
        };

        // Validate and save uploaded profile picture.

        if (req.files) {

            const file = req.files.user_pfp;

            if (!file || Object.keys(req.files).length !== 1) {
                return res.status(400).render("error", {
                    statusCode: 400,
                    title: "Bad Request",
                    message: "Invalid profile picture upload."
                });
            }

            const result = await saveImage(file);

            if (!result.valid) {
                return res.status(400).render("error", {
                    statusCode: 400,
                    title: "Bad Request",
                    message: result.error
                });
            }

            updates.user_pfp = result.path;
        }

        // Update the database.

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            {
                $set: updates
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!updatedUser) {
            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "User not found."
            });
        }

        // Update the session with the new profile data.

        req.session.user.user_name =
            updatedUser.user_name;

        req.session.user.user_desc =
            updatedUser.user_desc;

        req.session.user.user_pfp =
            updatedUser.user_pfp;

        await logAudit({
            req,
            action: "PROFILE_UPDATED",
            targetType: "User",
            targetId: userId,
            outcome: "SUCCESS",
            details: `Updated profile details for ${updatedUser.user_name}`
        });

        return res.redirect("/profile");

    } catch (error) {

        console.error(
            "Error updating profile:",
            error.name
        );

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Error updating profile."
        });
    }
};

// ==================================================
// EXPORT CONTROLLER FUNCTIONS
// ==================================================

module.exports = {
    showProfile,
    showUserProfile,
    showEditProfile,
    updateProfile
};