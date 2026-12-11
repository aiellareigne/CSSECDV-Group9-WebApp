require("dotenv").config();

const mongoose = require("mongoose");

const User = require("./models/User");
const Post = require("./models/Post");
const Community = require("./models/Community");

const {hashPassword} = require("./services/passwordService");
const {initializeCommunities} = require("./services/communityService");

const DEMO_PASSWORD = "AnimoMeet123!";

// ==================================================
// CREATE DEMONSTRATION USER
// ==================================================

const seedUser = async (data) => {

    const existingUser = await User.findOne({
        email: data.email
    });

    if (existingUser) {

        console.log(
            `Account already exists: ${data.email}`
        );

        if (
            existingUser.role !== data.role ||
            existingUser.isBanned
        ) {
            console.warn(
                "Existing account requires manual review."
            );
        }

        return existingUser;
    }

    const hashedPassword = await hashPassword(
        DEMO_PASSWORD
    );

    const user = await User.create({
        ...data,
        password: hashedPassword,
        isBanned: false,
        sessionVersion: 0
    });

    console.log(`Created account: ${user.email}`);

    return user;
};

// ==================================================
// CREATE SAMPLE POST
// ==================================================

const seedPost = async (user, title, content, community) => {

    const existingPost = await Post.findOne({
        user_id: user._id,
        post_title: title,
        community_name: community
    });

    if (existingPost) {
        console.log(`Post already exists: ${title}`);
        return existingPost;
    }

    const post = await Post.create({
        user_id: user._id,
        post_title: title,
        post_content: content,
        community_name: community,
        attachment: null
    });

    console.log(`Created post: ${title}`);

    return post;
};

// ==================================================
// MAIN SEED FUNCTION
// ==================================================

const seed = async () => {

    try {

        if (process.env.NODE_ENV !== "development") {
            throw new Error(
                "Seeding is only allowed in development."
            );
        }

        await mongoose.connect(
            process.env.MONGODB_URI
        );

        console.log("Connected to MongoDB.");

        // Initialize the default communities.

        await initializeCommunities();

        const computerStudies = await Community.findOne({
            community_name: "Computer Studies"
        });

        const engineering = await Community.findOne({
            community_name: "Engineering"
        });

        if (!computerStudies || !engineering) {
            throw new Error(
                "Required communities were not found."
            );
        }

        // Create Admin.

        await seedUser({
            user_name: "Demo Administrator",
            email: "admin@example.com",
            role: "Admin",
            managedCommunities: []
        });

        // Create Moderator.

        await seedUser({
            user_name: "CCS Moderator",
            email: "moderator@example.com",
            role: "Moderator",
            managedCommunities: [
                computerStudies._id
            ]
        });

        // Create Students.

        const student1 = await seedUser({
            user_name: "Student One",
            email: "student1@example.com",
            role: "Student",
            managedCommunities: []
        });

        const student2 = await seedUser({
            user_name: "Student Two",
            email: "student2@example.com",
            role: "Student",
            managedCommunities: []
        });

        // Create sample posts.

        await seedPost(
            student1,
            "Computer Studies Discussion",
            "Sample 676767",
            computerStudies.community_name
        );

        await seedPost(
            student2,
            "Engineering Discussion",
            "AHHAHAHAHAHAHAHAHA",
            engineering.community_name
        );

        await seedPost(
            student2,
            "Software Development Project",
            "HELLOOOOOOO WORLD",
            computerStudies.community_name
        );

        console.log("\nDatabase seeding completed.");

    } catch (error) {

        console.error(
            "Database seeding failed:",
            error.message
        );

        process.exitCode = 1;

    } finally {

        await mongoose.disconnect();

        console.log("Disconnected from MongoDB.");
    }
};

seed();