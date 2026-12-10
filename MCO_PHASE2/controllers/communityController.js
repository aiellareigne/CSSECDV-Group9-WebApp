const Community = require("../models/Community");
const Post = require("../models/Post");
const Comment = require("../models/Comment");

const timeFormat = require("../utils/timeFormat");
const buildCommentTree = require("../utils/commentTree");

// ==================================================
// VIEW COMMUNITY
// ==================================================

const showCommunity = async (req, res) => {

    try {

        const { community_name } = req.params;

        // Retrieve all communities for the sidebar.

        const communities = await Community.find()
            .lean();

        // Retrieve the requested community.

        const community = await Community.findOne({
            community_name
        }).lean();

        if (!community) {

            return res.status(404).send(
                "Community not found."
            );
        }

        // Retrieve posts belonging to the community.
        // Support both old and new community name formats.

        const posts = await Post.find({
            community_name: {
                $in: [
                    community.community_name,
                    `a/${community.community_name}`
                ]
            }
        })
            .populate("user_id", "user_name user_pfp")
            .sort({ create_time: -1 })
            .lean();

        // Retrieve the IDs of all community posts.

        const postIds = posts.map(post => post._id);

        // Retrieve comments belonging to these posts.

        const comments = await Comment.find({
            parent_post_id: { $in: postIds }
        })
            .populate("user_id", "user_name user_pfp")
            .sort({ create_time: 1 })
            .lean();

        // Build the nested comment structure.

        const rootComments = buildCommentTree(comments);

        // Attach comments to their respective posts.

        for (const post of posts) {

            post.create_time = timeFormat(
                post.create_time
            );

            post.comments = rootComments.filter(
                comment =>
                    String(comment.parent_post_id) ===
                    String(post._id)
            );

            post.community_name =
                community.community_name;
        }

        // Render the community page.

        return res.render("viewcommpage", {
            user: req.session.user,
            community,
            posts,
            communities
        });

    } catch (error) {

        console.error(
            "Error fetching community:",
            error.name
        );

        return res.status(500).send(
            "Server error."
        );
    }
};

// ==================================================
// EXPLORE COMMUNITIES
// ==================================================

const showExplore = async (req, res) => {

    try {

        const communities = await Community.find()
            .lean();

        return res.render("explorepage", {
            user: req.session.user,
            communities
        });

    } catch (error) {

        console.error(
            "Error loading explore page:",
            error.name
        );

        return res.status(500).send(
            "Server error."
        );
    }
};

// ==================================================
// EXPORT CONTROLLER FUNCTIONS
// ==================================================

module.exports = {
    showCommunity,
    showExplore
};