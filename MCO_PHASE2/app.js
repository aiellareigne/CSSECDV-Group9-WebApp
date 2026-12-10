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
const bcrypt = require("bcrypt");
const { engine } = require("express-handlebars");
const mongoose = require("mongoose");
const fileUpload = require("express-fileupload");
const path = require("node:path");

const User = require("./models/User");
const Post = require("./models/Post");
const Community = require("./models/Community");
const Comment = require("./models/Comment");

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

// ==================================================
// AUTHENTICATION MIDDLEWARE
// ==================================================

const isAuthenticated = (req, res, next) => {
    if (req.session.user) {
        next();
    } else {
        res.redirect("/login");
    }
};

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
// HOME PAGE
// ==================================================

app.get("/", isAuthenticated, async (req, res) => {
    try {
        const communities = await Community.find({}).lean();

        const posts = await Post.find()
            .sort({ create_time: -1 })
            .populate("user_id", "user_name user_pfp")
            .lean();

        const postIds = posts.map(post => post._id);

        const comments = await Comment.find({
            parent_post_id: { $in: postIds }
        })
            .populate("user_id", "user_name user_pfp")
            .sort({ create_time: -1 })
            .lean();

        const commentMap = {};

        comments.forEach(comment => {
            commentMap[comment._id] = {
                ...comment,
                comments: []
            };
        });

        const rootComments = [];

        comments.forEach(comment => {
            if (comment.parent_comment_id) {
                commentMap[comment.parent_comment_id]
                    ?.comments.push(commentMap[comment._id]);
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

        res.render("main/mainpage", {
            user: req.session.user,
            posts,
            communities
        });

    } catch (error) {
        console.error("Error fetching posts:", error.name);
        res.status(500).send("Server error.");
    }
});

// ==================================================
// LOGIN
// ==================================================

app.get("/login", (req, res) => {
    if (req.session.user) {
        res.redirect("/profile");
    } else {
        res.render("loginpage");
    }
});

app.post("/login", async (req, res) => {
    const { email, password } = req.body;

    try {
        const user = await User.findOne({ email });

        if (!user) {
            return res.render("loginpage", {
                error: "Invalid credentials. Please try again."
            });
        }

        const isPasswordValid = await bcrypt.compare(
            password,
            user.password
        );

        if (isPasswordValid) {
            req.session.user = {
                user_name: user.user_name,
                user_pfp: user.user_pfp,
                user_desc: user.user_desc,
                date_join: user.date_join,
                email: user.email,
                userID: user._id
            };

            res.redirect("/profile");

        } else {
            res.render("loginpage", {
                error: "Invalid credentials. Please try again."
            });
        }

    } catch (error) {
        console.error("Login error:", error.name);
        res.status(500).send("Error logging in.");
    }
});

// ==================================================
// REGISTRATION
// ==================================================

app.get("/register", (req, res) => {
    if (req.session.user) {
        res.redirect("/profile");
    } else {
        res.render("registerpage");
    }
});

app.post("/register", async (req, res) => {
    const {
        agreement,
        email,
        password,
        confirmPassword
    } = req.body;

    try {
        if (password !== confirmPassword) {
            return res.render("registerpage", {
                error: "Passwords do not match."
            });
        }

        if (agreement !== "true") {
            return res.render("registerpage", {
                error: "You must accept the terms and conditions."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = new User({
            email,
            password: hashedPassword
        });

        await newUser.save();

        req.session.user = {
            user_name: newUser.user_name,
            user_pfp: newUser.user_pfp,
            user_desc: newUser.user_desc,
            date_join: newUser.date_join,
            email: newUser.email,
            userID: newUser._id
        };

        res.redirect("/profile");

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).render("registerpage", {
                error: "Unable to register with this email."
            });
        }

        console.error("Registration failed:", error.name);

        res.status(500).render("registerpage", {
            error: "An unexpected error occurred."
        });
    }
});

// ==================================================
// VIEW PROFILE
// ==================================================

app.get("/profile", isAuthenticated, async (req, res) => {
    try {
        const user = req.session.user;

        const communities = await Community.find({}).lean();

        // Retrieve only posts belonging to the logged-in user.

        const posts = await Post.find({
            user_id: user.userID
        })
            .sort({ create_time: -1 })
            .populate("user_id", "user_name user_pfp")
            .lean();

        const postIds = posts.map(post => post._id);

        const comments = await Comment.find({
            parent_post_id: { $in: postIds }
        })
            .populate("user_id", "user_name user_pfp")
            .sort({ create_time: -1 })
            .lean();

        const commentMap = {};

        comments.forEach(comment => {
            commentMap[comment._id] = {
                ...comment,
                comments: []
            };
        });

        const rootComments = [];

        comments.forEach(comment => {
            if (comment.parent_comment_id) {
                commentMap[comment.parent_comment_id]
                    ?.comments.push(commentMap[comment._id]);
            } else {
                rootComments.push(commentMap[comment._id]);
            }
        });

        posts.forEach(post => {
            const cleanCommunityName =
                post.community_name?.replace(/^a\//, "");

            const community = communities.find(
                comm => comm.community_name === cleanCommunityName
            );

            post.community_name = community
                ? community.community_name
                : "Unknown Community";

            post.comments = rootComments.filter(comment =>
                comment.parent_post_id?.toString() ===
                post._id.toString()
            );

            post.create_time = timeFormat(post.create_time);
        });

        // Retrieve all comments made by the logged-in user.

        const userComments = await Comment.find({
            user_id: user.userID
        })
            .populate("parent_post_id", "post_title")
            .populate("user_id", "user_name user_pfp")
            .sort({ create_time: -1 })
            .lean();

        res.render("viewprofilepage", {
            user,
            currentUser: user,
            isOwnProfile: true,
            posts,
            comments: userComments,
            communities
        });

    } catch (error) {
        console.error("Error fetching profile:", error.name);
        res.status(500).send("Server error.");
    }
});

// ==================================================
// EDIT PROFILE
// ==================================================

app.get("/profile/edit", isAuthenticated, async (req, res) => {
    try {
        const communities = await Community.find({}).lean();

        res.render("editprofilepage", {
            user: req.session.user,
            communities
        });

    } catch (error) {
        console.error("Error loading profile editor:", error.name);
        res.status(500).send("Server error.");
    }
});

// ==================================================
// VIEW ANOTHER USER'S PROFILE
// ==================================================

app.get("/profile/:id", isAuthenticated, async (req, res) => {
    try {
        const { id } = req.params;
        const currentUser = req.session.user;

        // Validate user ID.
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).send("Invalid user ID.");
        }

        // Redirect to own profile if IDs match.
        if (String(currentUser.userID) === id) {
            return res.redirect("/profile");
        }

        // Retrieve public profile information only.
        const profileUser = await User.findById(id)
            .select("user_name user_pfp user_desc date_join")
            .lean();

        if (!profileUser) {
            return res.status(404).send("User not found.");
        }

        const communities = await Community.find().lean();

        // Retrieve posts belonging to the selected user.
        const posts = await Post.find({
            user_id: id
        })
            .populate("user_id", "user_name user_pfp")
            .sort({ create_time: -1 })
            .lean();

        const postIds = posts.map(post => post._id);

        const postComments = await Comment.find({
            parent_post_id: { $in: postIds }
        })
            .populate("user_id", "user_name user_pfp")
            .sort({ create_time: -1 })
            .lean();

        const commentMap = new Map();

        for (const comment of postComments) {
            commentMap.set(String(comment._id), {
                ...comment,
                comments: []
            });
        }

        const rootComments = [];

        for (const comment of postComments) {
            const node = commentMap.get(String(comment._id));

            const parent = comment.parent_comment_id
                ? commentMap.get(String(comment.parent_comment_id))
                : null;

            if (parent) {
                parent.comments.push(node);
            } else {
                rootComments.push(node);
            }
        }

        for (const post of posts) {
            post.create_time = timeFormat(post.create_time);

            post.community_name =
                post.community_name?.replace(/^a\//, "");

            post.comments = rootComments.filter(comment =>
                String(comment.parent_post_id) === String(post._id)
            );
        }

        // Retrieve comments written by the selected user.
        const userComments = await Comment.find({
            user_id: id
        })
            .populate("user_id", "user_name user_pfp")
            .populate("parent_post_id", "post_title")
            .sort({ create_time: -1 })
            .lean();

        res.render("viewprofilepage", {
            user: profileUser,
            currentUser,
            isOwnProfile: false,
            posts,
            comments: userComments,
            communities
        });

    } catch (error) {
        console.error("Error fetching user profile:", error.name);
        res.status(500).send("Error fetching user profile.");
    }
});

// ==================================================
// UPDATE PROFILE
// ==================================================

app.post("/profile/update", async (req, res) => {
    try {
        if (!req.session.user) {
            return res.status(401).send(
                "Unauthorized: Please log in."
            );
        }

        const userId = req.session.user.userID;

        const { user_name, user_desc } = req.body;

        // Image uploads are temporarily disabled
        // until secure file validation is implemented.

        if (req.files?.profilePicture) {
            return res.status(400).send(
                "Profile image uploads are temporarily disabled."
            );
        }

        const updateData = {
            user_name,
            user_desc
        };

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            updateData,
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!updatedUser) {
            return res.status(404).send("User not found.");
        }

        req.session.user.user_name = updatedUser.user_name;
        req.session.user.user_desc = updatedUser.user_desc;

        res.redirect("/profile");

    } catch (error) {
        console.error("Error updating profile:", error.name);
        res.status(500).send("Error updating profile.");
    }
});

// ==================================================
// LOGOUT
// ==================================================

app.get("/logout", (req, res) => {
    req.session.destroy(() => {
        res.clearCookie("connect.sid");
        res.clearCookie("sessionId");

        res.redirect("/");
    });
});

// ==================================================
// TRENDING PAGE
// ==================================================

app.get("/trending", isAuthenticated, async (req, res) => {
    try {
        const communities = await Community.find({}).lean();

        const trendingPosts = await Post.find()
            .sort({ upvotes: -1 })
            .populate("user_id", "user_name user_pfp")
            .lean();

        const postIds = trendingPosts.map(post => post._id);

        const comments = await Comment.find({
            parent_post_id: { $in: postIds }
        })
            .populate("user_id", "user_name user_pfp")
            .sort({ create_time: -1 })
            .lean();

        const commentMap = {};

        comments.forEach(comment => {
            comment.create_time = timeFormat(comment.create_time);

            commentMap[comment._id] = {
                ...comment,
                comments: []
            };
        });

        const rootComments = [];

        comments.forEach(comment => {
            if (comment.parent_comment_id) {
                commentMap[comment.parent_comment_id]
                    ?.comments.push(commentMap[comment._id]);
            } else {
                rootComments.push(commentMap[comment._id]);
            }
        });

        trendingPosts.forEach(post => {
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

        res.render("trendingpage", {
            user: req.session.user,
            posts: trendingPosts,
            communities
        });

    } catch (error) {
        console.error("Error fetching trending posts:", error.name);
        res.status(500).send("Error fetching trending posts.");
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
// CREATE POST PAGE
// ==================================================

app.get("/create-post", isAuthenticated, async (req, res) => {
    try {
        const communities = await Community.find({}).lean();

        res.render("createpostpage", {
            user: req.session.user,
            communities
        });

    } catch (error) {
        console.error("Error loading create post:", error.name);
        res.status(500).send("Server error.");
    }
});

// ==================================================
// SUBMIT POST
// ==================================================

app.post("/submit-post", isAuthenticated, async (req, res) => {
    try {
        const user = req.session.user;

        const communities = await Community.find({}).lean();

        const { community, title, content } = req.body;

        const invalid = (error) => {
            return res.status(400).render("createpostpage", {
                error,
                user,
                communities
            });
        };

        // Validate the post title.

        if (typeof title !== "string" || !title.trim()) {
            return invalid(
                "Title of the post cannot be empty."
            );
        }

        // Validate the post content.

        if (typeof content !== "string" || !content.trim()) {
            return invalid(
                "Content of the post cannot be empty."
            );
        }

        // Verify that the selected community exists.

        if (
            typeof community !== "string" ||
            !communities.some(
                c => c.community_name === community
            )
        ) {
            return invalid("Invalid community.");
        }

        // Temporarily disable image uploads until
        // secure image validation is implemented.

        if (req.files?.image) {
            return invalid(
                "Image uploads are temporarily disabled."
            );
        }

        const attachment = null;

        const post = await Post.create({
            user_id: user.userID,
            community_name: community,
            post_title: title.trim(),
            post_content: content.trim(),
            attachment
        });

        res.redirect(`/view-post/${post._id}`);

    } catch (error) {
        console.error("Error creating post:", error.name);
        res.status(500).send("Error creating post.");
    }
});

// ==================================================
// VIEW INDIVIDUAL POST
// ==================================================

app.get("/view-post/:id", isAuthenticated, async (req, res) => {
    try {
        const { id } = req.params;

        // Validate the ID before querying MongoDB.

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).send("Invalid post ID.");
        }

        const user = req.session.user;

        const communities = await Community.find({}).lean();

        const post = await Post.findById(id).lean();

        // Check whether the post exists.

        if (!post) {
            return res.status(404).send("Post not found.");
        }

        // Retrieve only the necessary author information.

        const post_user = await User.findById(post.user_id)
            .select("user_name user_pfp")
            .lean();

        if (!post_user) {
            return res.status(404).send("Post author not found.");
        }

        // Retrieve all comments belonging to the post.

        const comments = await Comment.find({
            parent_post_id: post._id
        })
            .populate("user_id", "user_name user_pfp")
            .sort({ create_time: -1 })
            .lean();

        // Build nested comment structure.

        const commentMap = new Map(
            comments.map(comment => [
                String(comment._id),
                {
                    ...comment,
                    comments: []
                }
            ])
        );

        const rootComments = [];

        for (const comment of comments) {
            const node = commentMap.get(String(comment._id));

            const parent =
                comment.parent_comment_id &&
                commentMap.get(
                    String(comment.parent_comment_id)
                );

            if (parent) {
                parent.comments.push(node);
            } else {
                rootComments.push(node);
            }
        }

        post.comments = rootComments;

        post.create_time = timeFormat(post.create_time);

        post.community_name =
            post.community_name?.replace(/^a\//, "");

        res.render("viewpostpage", {
            user,
            post,
            post_user,
            comments: rootComments,
            communities
        });

    } catch (error) {
        console.error("Error fetching post:", error.name);
        res.status(500).send("Server error.");
    }
});

// ==================================================
// POST LINK COMPATIBILITY
// ==================================================

// Supports existing links in profile and community pages.

app.get("/post/:id", isAuthenticated, (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return res.status(400).send("Invalid post ID.");
    }

    res.redirect(`/view-post/${req.params.id}`);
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
// TIME FORMATTING
// ==================================================

const timeFormat = (timestamp) => {
    const now = new Date();

    const diffMs = now - new Date(timestamp);

    const diffSec = Math.floor(diffMs / 1000);

    if (diffSec < 60) {
        return `${diffSec} second${diffSec !== 1 ? "s" : ""} ago`;
    }

    const diffMin = Math.floor(diffSec / 60);

    if (diffMin < 60) {
        return `${diffMin} minute${diffMin !== 1 ? "s" : ""} ago`;
    }

    const diffHr = Math.floor(diffMin / 60);

    if (diffHr < 24) {
        return `${diffHr} hour${diffHr !== 1 ? "s" : ""} ago`;
    }

    const diffDay = Math.floor(diffHr / 24);

    if (diffDay < 365) {
        return `${diffDay} day${diffDay !== 1 ? "s" : ""} ago`;
    }

    const diffYear = Math.floor(diffDay / 365);

    return `${diffYear} year${diffYear !== 1 ? "s" : ""} ago`;
};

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