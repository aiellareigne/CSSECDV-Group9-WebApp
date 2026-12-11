const mongoose = require("mongoose");
const User = require("../models/User");
const Community = require("../models/Community");

const {
    validatePassword,
    hashPassword
} = require("../services/passwordService");

const ROLES = ["Admin", "Moderator", "Student"];

// ==================================================
// VALIDATE COMMUNITY ASSIGNMENTS
// ==================================================

const validateCommunities = async (input) => {

    const ids = input === undefined
        ? []
        : Array.isArray(input)
            ? input
            : [input];

    if (!ids.every(id =>
        typeof id === "string" &&
        mongoose.isObjectIdOrHexString(id)
    )) {
        return null;
    }

    const uniqueIds = [...new Set(ids)];

    const count = await Community.countDocuments({
        _id: { $in: uniqueIds }
    });

    if (count !== uniqueIds.length) {
        return null;
    }

    return uniqueIds;
};

// ==================================================
// SHOW ADMIN DASHBOARD
// ==================================================

const showDashboard = async (req, res) => {

    try {

        const users = await User.find()
            .select("user_name email role isBanned")
            .sort({ role: 1, user_name: 1 })
            .lean();

        return res.render("adminpage", {
            user: req.session.user,
            users,

            adminCount: users.filter(
                u => u.role === "Admin"
            ).length,

            moderatorCount: users.filter(
                u => u.role === "Moderator"
            ).length,

            studentCount: users.filter(
                u => u.role === "Student"
            ).length
        });

    } catch (error) {

        console.error("Admin dashboard failed:", error.name);

        return res.status(500).send(
            "Unable to load Admin dashboard."
        );
    }
};

// ==================================================
// SHOW EDIT USER PAGE
// ==================================================

const showEditUser = async (req, res) => {

    try {

        const { id } = req.params;

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).send("Invalid user ID.");
        }

        const targetUser = await User.findById(id)
            .select(
                "user_name email role managedCommunities isBanned"
            )
            .lean();

        if (!targetUser) {
            return res.status(404).send("User not found.");
        }

        const communities = await Community.find()
            .select("community_name")
            .lean();

        const assignedIds = targetUser.managedCommunities
            .map(id => id.toString());

        const communityOptions = communities.map(
            community => ({
                ...community,

                assigned: assignedIds.includes(
                    community._id.toString()
                )
            })
        );

        const roleOptions = ROLES.map(role => ({
            value: role,
            selected: role === targetUser.role
        }));

        return res.render("adminedituserpage", {
            user: req.session.user,
            targetUser,
            communities: communityOptions,
            roles: roleOptions
        });

    } catch (error) {

        console.error("User retrieval failed:", error.name);

        return res.status(500).send(
            "Unable to retrieve user."
        );
    }
};

// ==================================================
// UPDATE USER ROLE AND COMMUNITY ASSIGNMENTS
// ==================================================

const updateUser = async (req, res) => {

    try {

        const { id } = req.params;

        const {
            role,
            managedCommunities
        } = req.body || {};

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).send("Invalid user ID.");
        }

        // Prevent Admins from changing their own role.

        if (
            id.toLowerCase() ===
            String(req.authUser._id).toLowerCase()
        ) {
            return res.status(403).send(
                "You cannot modify your own role."
            );
        }

        if (!ROLES.includes(role)) {
            return res.status(400).send("Invalid role.");
        }

        const communityIds =
            await validateCommunities(managedCommunities);

        if (communityIds === null) {
            return res.status(400).send(
                "Invalid community assignment."
            );
        }

        if (
            role === "Moderator" &&
            communityIds.length === 0
        ) {
            return res.status(400).send(
                "Assign at least one community to the Moderator."
            );
        }

        const updatedUser = await User.findByIdAndUpdate(
            id,
            {
                $set: {
                    role,

                    managedCommunities:
                        role === "Moderator"
                            ? communityIds
                            : []
                },

                $inc: {
                    sessionVersion: 1
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!updatedUser) {
            return res.status(404).send("User not found.");
        }

        return res.redirect("/admin/users");

    } catch (error) {

        console.error("User update failed:", error.name);

        return res.status(500).send(
            "Unable to update user."
        );
    }
};

// ==================================================
// BAN OR UNBAN USER
// ==================================================

const updateBanStatus = async (req, res) => {

    try {

        const { id } = req.params;
        const { isBanned } = req.body || {};

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).send("Invalid user ID.");
        }

        // Prevent Admins from banning themselves.

        if (
            id.toLowerCase() ===
            String(req.authUser._id).toLowerCase()
        ) {
            return res.status(403).send(
                "You cannot ban your own account."
            );
        }

        if (!["true", "false"].includes(isBanned)) {
            return res.status(400).send(
                "Invalid ban status."
            );
        }

        const updatedUser = await User.findByIdAndUpdate(
            id,
            {
                $set: {
                    isBanned: isBanned === "true"
                },

                $inc: {
                    sessionVersion: 1
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!updatedUser) {
            return res.status(404).send("User not found.");
        }

        return res.redirect("/admin/users");

    } catch (error) {

        console.error("Ban status update failed:", error.name);

        return res.status(500).send(
            "Unable to update account status."
        );
    }
};

module.exports = {
    showDashboard,
    showEditUser,
    updateUser,
    updateBanStatus
};