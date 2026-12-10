const Community = require("../models/Community");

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
        community_desc: "For the aspiring entrepreneurs looking to make a profit, this one’s for you! This community is targeted towards people looking into a future in business. Managing finances, developing marketing strategies, generating revenue, and more, we got you covered. Join this community now to start reaching your business goals together!",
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

// ==================================================
// INITIALIZE DEFAULT COMMUNITIES
// ==================================================

const initializeCommunities = async () => {

    let insertedCount = 0;

    for (const community of communities) {

        const result = await Community.updateOne(
            {
                community_name: community.community_name
            },
            {
                $setOnInsert: community
            },
            {
                upsert: true,
                runValidators: true
            }
        );

        insertedCount += result.upsertedCount;
    }

    if (insertedCount > 0) {

        console.log(
            `Initialized ${insertedCount} default communities.`
        );

    } else {

        console.log(
            "Default communities already initialized."
        );
    }
};

// ==================================================
// EXPORT SERVICE FUNCTIONS
// ==================================================

module.exports = {
    initializeCommunities
};