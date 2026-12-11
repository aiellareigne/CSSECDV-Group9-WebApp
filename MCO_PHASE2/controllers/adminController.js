const mongoose = require("mongoose");
const User = require("../models/User");
const Community = require("../models/Community");
const AuditLog = require("../models/AuditLog");
const { logAudit } = require("../services/auditService");

const {
    validatePassword,
    hashPassword
} = require("../services/passwordService");

const ROLES = ["Admin", "Moderator", "Student"];
const PRIVILEGED_ROLES = ["Admin", "Moderator"];
const OUTCOMES = ["SUCCESS", "FAILURE", "BLOCKED"];

// Escape user search strings safely before building RegExp
const escapeRegex = (str) =>
    str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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
            .select("user_name email role isBanned managedCommunities")
            .populate("managedCommunities", "community_name")
            .sort({ role: 1, user_name: 1 })
            .lean();

        return res.render("adminpage", {
            user: req.session.user,
            users,
            created: req.query.created === "true",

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

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to load Admin dashboard."
        });
    }
};

// ==================================================
// SHOW CREATE PRIVILEGED ACCOUNT PAGE
// ==================================================

const showCreateUser = async (req, res) => {

    try {

        const communities = await Community.find()
            .select("community_name")
            .sort({ community_name: 1 })
            .lean();

        return res.render("admincreateuserpage", {
            user: req.session.user,
            communities,
            roles: PRIVILEGED_ROLES
        });

    } catch (error) {

        console.error("Create user form failed:", error.name);

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to load account creation form."
        });
    }
};

// ==================================================
// CREATE ADMIN OR MODERATOR ACCOUNT
// ==================================================

const createUser = async (req, res) => {

    const renderWithError = async (error, status = 400) => {
        const communities = await Community.find()
            .select("community_name")
            .sort({ community_name: 1 })
            .lean();

        return res.status(status).render("admincreateuserpage", {
            user: req.session.user,
            communities,
            roles: PRIVILEGED_ROLES,
            error,
            formData: {
                user_name: req.body?.user_name || "",
                email: req.body?.email || "",
                role: req.body?.role || "Moderator"
            }
        });
    };

    try {

        const {
            user_name,
            email,
            password,
            confirmPassword,
            role,
            managedCommunities
        } = req.body || {};

        if (
            typeof user_name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            typeof confirmPassword !== "string" ||
            typeof role !== "string"
        ) {
            return renderWithError("Invalid account registration fields.");
        }

        const cleanName = user_name.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (cleanName.length < 3 || cleanName.length > 30) {
            return renderWithError("Username must be between 3 and 30 characters.");
        }

        if (!/^[a-zA-Z0-9_.-]+$/.test(cleanName)) {
            return renderWithError("Username may only contain letters, numbers, dots, underscores, or hyphens.");
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return renderWithError("Please provide a valid email address.");
        }

        if (!PRIVILEGED_ROLES.includes(role)) {
            return renderWithError("Admins can only create Admin or Moderator accounts here.");
        }

        if (password !== confirmPassword) {
            return renderWithError("Passwords do not match.");
        }

        const passwordCheck = validatePassword(password);
        if (!passwordCheck.valid) {
            return renderWithError(passwordCheck.errors.join(" "));
        }

        const communityIds = await validateCommunities(managedCommunities);
        if (communityIds === null) {
            return renderWithError("Invalid community selection.");
        }

        if (role === "Moderator" && communityIds.length === 0) {
            return renderWithError("Assign at least one community to the Moderator.");
        }

        const existingUser = await User.findOne({
            $or: [
                { email: cleanEmail },
                { user_name: cleanName }
            ]
        }).lean();

        if (existingUser) {
            return renderWithError("An account with that email or username already exists.", 409);
        }

        const hashedPassword = await hashPassword(password);

        const newUser = await User.create({
            user_name: cleanName,
            email: cleanEmail,
            password: hashedPassword,
            role,
            managedCommunities: role === "Moderator" ? communityIds : [],
            passwordChangedAt: new Date()
        });

        await logAudit({
            req,
            action: "ADMIN_CREATE_ACCOUNT",
            targetType: "User",
            targetId: newUser._id,
            outcome: "SUCCESS",
            details: `Created ${role} account for ${cleanName} (${cleanEmail})`
        });

        return res.redirect("/admin/users?created=true");

    } catch (error) {

        console.error("Create privileged user failed:", error.name);

        return renderWithError("Unable to create account. Please try again.", 500);
    }
};

// ==================================================
// SHOW EDIT USER PAGE
// ==================================================

const showEditUser = async (req, res) => {

    try {

        const { id } = req.params;

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid user ID."
            });
        }

        const targetUser = await User.findById(id)
            .select(
                "user_name email role managedCommunities isBanned"
            )
            .lean();

        if (!targetUser) {
            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "User not found."
            });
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

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to retrieve user."
        });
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
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid user ID."
            });
        }

        // Prevent Admins from changing their own role.

        if (
            id.toLowerCase() ===
            String(req.authUser._id).toLowerCase()
        ) {
            await logAudit({
                req,
                action: "ROLE_CHANGE_BLOCKED",
                targetType: "User",
                targetId: id,
                outcome: "BLOCKED",
                details: "Admin attempted to modify their own role."
            });

            return res.status(403).render("error", {
                statusCode: 403,
                title: "Access Denied",
                message: "You cannot modify your own role."
            });
        }

        if (!ROLES.includes(role)) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid role."
            });
        }

        const communityIds =
            await validateCommunities(managedCommunities);

        if (communityIds === null) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid community assignment."
            });
        }

        if (
            role === "Moderator" &&
            communityIds.length === 0
        ) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Assign at least one community to the Moderator."
            });
        }

        const previousUser = await User.findById(id)
            .select("user_name role")
            .lean();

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
            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "User not found."
            });
        }

        await logAudit({
            req,
            action: "ROLE_UPDATED",
            targetType: "User",
            targetId: updatedUser._id,
            outcome: "SUCCESS",
            details: `Changed ${updatedUser.user_name} role from ${previousUser?.role || "unknown"} to ${role} (assigned communities: ${role === "Moderator" ? communityIds.length : 0})`
        });

        return res.redirect("/admin/users");

    } catch (error) {

        console.error("User update failed:", error.name);

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to update user."
        });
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
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid user ID."
            });
        }

        // Prevent Admins from banning themselves.

        if (
            id.toLowerCase() ===
            String(req.authUser._id).toLowerCase()
        ) {
            await logAudit({
                req,
                action: "USER_BAN_BLOCKED",
                targetType: "User",
                targetId: id,
                outcome: "BLOCKED",
                details: "Admin attempted to ban their own account."
            });

            return res.status(403).render("error", {
                statusCode: 403,
                title: "Access Denied",
                message: "You cannot ban your own account."
            });
        }

        if (!["true", "false"].includes(isBanned)) {
            return res.status(400).render("error", {
                statusCode: 400,
                title: "Bad Request",
                message: "Invalid ban status."
            });
        }

        const banFlag = isBanned === "true";

        const updatedUser = await User.findByIdAndUpdate(
            id,
            {
                $set: {
                    isBanned: banFlag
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
            return res.status(404).render("error", {
                statusCode: 404,
                title: "Not Found",
                message: "User not found."
            });
        }

        await logAudit({
            req,
            action: banFlag ? "USER_BANNED" : "USER_UNBANNED",
            targetType: "User",
            targetId: updatedUser._id,
            outcome: "SUCCESS",
            details: `${banFlag ? "Banned" : "Unbanned"} user ${updatedUser.user_name} (${updatedUser.role})`
        });

        return res.redirect("/admin/users");

    } catch (error) {

        console.error("Ban status update failed:", error.name);

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to update account status."
        });
    }
};

// ==================================================
// READ-ONLY AUDIT LOG VIEWER
// ==================================================

const showAuditLogs = async (req, res) => {

    try {

        const rawSearch = typeof req.query.search === "string"
            ? req.query.search.trim().slice(0, 100)
            : "";

        const rawRole = typeof req.query.role === "string"
            ? req.query.role.trim()
            : "";

        const rawOutcome = typeof req.query.outcome === "string"
            ? req.query.outcome.trim()
            : "";

        const rawAction = typeof req.query.action === "string"
            ? req.query.action.trim().slice(0, 60)
            : "";

        const rawDate = typeof req.query.date === "string"
            ? req.query.date.trim()
            : "";

        const filter = {};

        if (["Admin", "Moderator", "Student", "Anonymous", "System"].includes(rawRole)) {
            filter.actorRole = rawRole;
        }

        if (OUTCOMES.includes(rawOutcome)) {
            filter.outcome = rawOutcome;
        }

        if (rawAction) {
            filter.action = {
                $regex: escapeRegex(rawAction),
                $options: "i"
            };
        }

        if (rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
            const start = new Date(`${rawDate}T00:00:00.000Z`);
            const end = new Date(`${rawDate}T23:59:59.999Z`);
            if (!Number.isNaN(start.getTime())) {
                filter.timestamp = { $gte: start, $lte: end };
            }
        }

        if (rawSearch) {
            const safePattern = escapeRegex(rawSearch);
            filter.$or = [
                { actorUsername: { $regex: safePattern, $options: "i" } },
                { action: { $regex: safePattern, $options: "i" } },
                { targetType: { $regex: safePattern, $options: "i" } },
                { targetId: { $regex: safePattern, $options: "i" } },
                { details: { $regex: safePattern, $options: "i" } },
                { ipAddress: { $regex: safePattern, $options: "i" } }
            ];
        }

        const logs = await AuditLog.find(filter)
            .sort({ timestamp: -1 })
            .limit(200)
            .lean();

        const formattedLogs = logs.map((entry) => ({
            ...entry,
            formattedTimestamp: entry.timestamp
                ? new Date(entry.timestamp).toISOString().replace("T", " ").slice(0, 19) + " UTC"
                : "N/A"
        }));

        const distinctActions = await AuditLog.distinct("action");

        return res.render("adminlogs", {
            user: req.session.user,
            logs: formattedLogs,
            totalShown: formattedLogs.length,
            distinctActions: distinctActions.sort(),
            filters: {
                search: rawSearch,
                role: rawRole,
                outcome: rawOutcome,
                action: rawAction,
                date: rawDate
            }
        });

    } catch (error) {

        console.error("Audit log retrieval failed:", error.name);

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to load audit logs."
        });
    }
};

module.exports = {
    showDashboard,
    showCreateUser,
    createUser,
    showEditUser,
    updateUser,
    updateBanStatus,
    showAuditLogs
};