const User = require("../models/User");
const mongoose = require("mongoose");

const isAuthenticated = async (
    req,
    res,
    next
) => {

    try {

        const sessionUser = req.session?.user;

        if (!sessionUser) {
            return res.redirect("/login");
        }

        if (
            !mongoose.isObjectIdOrHexString(
                sessionUser.userID
            )
        ) {
            return res.redirect("/login");
        }

        const user = await User.findById(
            sessionUser.userID
        )
            .select(
                "role isBanned sessionVersion managedCommunities"
            )
            .lean();

        // Reject deleted, banned or outdated accounts.

        if (
            !user ||
            user.isBanned ||
            sessionUser.sessionVersion !==
                user.sessionVersion
        ) {

            return req.session.destroy(() => {

                res.clearCookie("connect.sid");
                res.clearCookie("sessionId");

                return res.redirect("/login");
            });
        }

        // Use current database authorization information.

        req.authUser = user;

        req.session.user.role = user.role;

        return next();

    } catch (error) {

        console.error(
            "Authentication verification failed:",
            error.name
        );

        // Fail securely if authentication cannot be verified.

        return res.status(503).send(
            "Unable to verify authentication."
        );
    }
};

module.exports = {
    isAuthenticated
};