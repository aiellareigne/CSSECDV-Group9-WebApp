require("dotenv").config();
if (!process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.length < 32) {
    throw new Error("SESSION_SECRET is missing or too short.");
}

if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not configured.");
}

const express = require("express");
const session = require("express-session");
const cookieParser = require("cookie-parser");
const { engine } = require("express-handlebars");
const mongoose = require("mongoose");
const fileUpload = require("express-fileupload");
const path = require("node:path");

const User = require("./models/User");
const Post = require("./models/Post");
const Community = require("./models/Community");
const Comment = require("./models/Comment");
const timeFormat = require("./utils/timeFormat");

const {
    isAuthenticated
} = require("./middleware/authentication");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const postRoutes = require("./routes/postRoutes");

const app = express();

// ==================================================
// APPLICATION CONFIGURATION
// ==================================================

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

app.use(
    fileUpload({
        limits: {
            fileSize: 5 * 1024 * 1024,
            files: 1
        },
        abortOnLimit: true
    })
);

// ==================================================
// SESSION CONFIGURATION
// ==================================================

// Temporary session configuration.
// This will be replaced during authentication hardening.

app.use(
    session({
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false
    })
);

app.use(cookieParser());

app.use("/", authRoutes);
app.use("/", userRoutes);
app.use("/", postRoutes);

// ==================================================
// DEFAULT COMMUNITIES
// ==================================================

const communities = [
    {
        community_name: "Computer Studies",
        community_desc: "In a world of ever-evolving technology, we are the pioneers of the future! Home to the students under computer studies, we cater to students interested in learning the backends of the machines that make this modern world. Join our community for the latest tech talks, handy coding tips, competitive challenges, and more.",
        community_pfp: "/pictures/computerstudies.png"
    },
    {
        community_name: "Science",
        community_desc: "A space for all things science! Whether you're into biology, chemistry, physics, or any other field, this is the place to discuss discoveries, share insights, ask questions, and dive into the wonders of the natural world. From the latest research to mind-boggling facts, let's explore science together!",
        community_pfp: "/pictures/science.png"
    },
    {
        community_name: "Engineering",
        community_desc: "A community for aspiring and current engineers at DLSU. Whether you’re into mechanical, civil, electrical, or any other branch, this is the place to discuss projects, share resources, ask questions, and collaborate. Let’s work together to solve problems and push the boundaries of engineering.",
        community_pfp: "/pictures/engineering.jpg"
    },
    {
        community_name: "Liberal Arts",
        community_desc: "A place for DLSU students and anyone passionate about the humanities, arts, and social sciences. Whether you’re into literature, philosophy, sociology, or art history, this space is for exploring, discussing, and expanding your ideas. Let’s engage in meaningful conversations and broaden our understanding of the world through diverse perspectives.",
        community_pfp: "/pictures/liberalarts.jpg"
    },
    {
        community_name: "Business",
        community_desc: "For the aspiring entrepreneurs looking to make a profit, this one’s for you! This community is targeted towards people looking into a future in business. Managing finances, developing marketing strategies, generating revenue, and more, we got you covered. Join our community now to start reaching your business goals together!",
        community_pfp: "/pictures/business.jpg"
    },
    {
        community_name: "Economics",
        community_desc: "Join our community of economics enthusiasts, where we explore everything from global markets to real-world policies. Engage in thought-provoking discussions, learn from experts, and connect with like-minded individuals passionate about understanding the world of economics. Let’s dive into the dynamic world of economics, together!",
        community_pfp: "/pictures/economics.jpg"
    },
    {
        community_name: "Law",
        community_desc: "Join our community of law enthusiasts, where we explore legal theories, current events, and landmark cases. Engage in insightful discussions, learn from legal experts, and connect with others passionate about understanding the world of law. Let’s delve into the complexities of law, together!",
        community_pfp: "/pictures/law.png"
    },
    {
        community_name: "Education",
        community_desc: "“Education is the most powerful weapon which you can use to change the world.” —Nelson Mandela. Home to aspiring educators who seek to inspire others, the learning never stops there. Join our community now to share teaching tips on and new knowledge with one another!",
        community_pfp: "/pictures/education.png"
    }
];

// Initialize communities only when the collection is empty.

async function initializeCommunities() {
    const count = await Community.countDocuments();

    if (count === 0) {
        await Community.insertMany(communities);
        console.log("Inserted default communities into MongoDB!");
    }
}

// ==================================================
// COMMUNITY PAGE
// ==================================================

app.get("/community/:community_name", async (req, res) => {
    try {
        const communities = await Community.find({}).lean();

        const community = await Community.findOne({
            community_name: req.params.community_name
        }).lean();

        if (!community) {
            return res.status(404).send("Community not found.");
        }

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

        const postIds = posts.map(post => post._id);

        let comments = [];

        if (postIds.length > 0) {
            comments = await Comment.find({
                parent_post_id: { $in: postIds }
            })
                .populate("user_id", "user_name user_pfp")
                .sort({ create_time: 1 })
                .lean();
        }

        const commentMap = {};

        comments.forEach(comment => {
            commentMap[comment._id] = {
                ...comment,
                comments: []
            };
        });

        const rootComments = [];

        comments.forEach(comment => {
            if (
                comment.parent_comment_id &&
                commentMap[comment.parent_comment_id]
            ) {
                commentMap[comment.parent_comment_id]
                    .comments.push(commentMap[comment._id]);
            } else {
                rootComments.push(commentMap[comment._id]);
            }
        });

        posts.forEach(post => {
            post.create_time = timeFormat(post.create_time);

            post.comments = rootComments.filter(comment =>
                comment.parent_post_id?.toString() ===
                post._id.toString()
            );

            const cleanCommunityName =
                post.community_name?.replace(/^a\//, "");

            const community = communities.find(
                comm => comm.community_name === cleanCommunityName
            );

            post.community_name = community
                ? community.community_name
                : "Unknown Community";
        });

        res.render("viewcommpage", {
            user: req.session.user,
            community,
            posts,
            communities
        });

    } catch (error) {
        console.error("Error fetching community:", error.name);
        res.status(500).send("Server error.");
    }
});


// ==================================================
// EXPLORE PAGE
// ==================================================

app.get("/explore", async (req, res) => {
    try {
        const communities = await Community.find({}).lean();

        res.render("explorepage", {
            user: req.session.user,
            communities
        });

    } catch (error) {
        console.error("Error loading explore page:", error.name);
        res.status(500).send("Server error.");
    }
});

// ==================================================
// SUBMIT COMMENT AND NESTED REPLIES
// ==================================================

app.post(
    ["/submit-comment", "/comment"],
    isAuthenticated,
    async (req, res) => {
        try {
            const user = req.session.user;

            const refId =
                req.body.ref_id ??
                req.body.reference_id ??
                req.body.parent_id;

            const content =
                req.body.content ??
                req.body.textbox;

            // Validate reference ID.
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
            const refPost = await Post.findById(refId).lean();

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

            await Comment.create({
                user_id: user.userID,
                parent_post_id: parentPostId,
                parent_comment_id: parentCommentId,
                comment_content: content.trim()
            });

            return res.redirect(
                `/view-post/${parentPostId}`
            );

        } catch (error) {
            console.error("Error posting comment:", error.name);

            return res.status(500).send(
                "Error posting comment."
            );
        }
    }
);

// ==================================================
// HANDLEBARS CONFIGURATION
// ==================================================

app.engine(
    "hbs",
    engine({
        extname: ".hbs",

        defaultLayout: false,

        partialsDir: path.join(
            __dirname,
            "views",
            "partials"
        ),

        helpers: {
            formatDate: function (date) {
                if (!date) {
                    return "N/A";
                }

                return new Date(date)
                    .toISOString()
                    .split("T")[0];
            }
        }
    })
);

app.set("view engine", "hbs");

app.set(
    "views",
    path.join(__dirname, "views")
);

// ==================================================
// DATABASE CONNECTION AND SERVER STARTUP
// ==================================================

const PORT = Number(process.env.PORT || 3000);

async function start() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);

        console.log("Connected to MongoDB.");

        await initializeCommunities();

        app.listen(PORT, "127.0.0.1", () => {
            console.log(`Listening to port ${PORT}`);
        });

    } catch (error) {
        console.error("Startup failed:", error.name);

        process.exitCode = 1;

        await mongoose.disconnect();
    }
}

start();