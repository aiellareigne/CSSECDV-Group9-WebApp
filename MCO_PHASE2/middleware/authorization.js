const Community = require("../models/Community");
const { logAudit } = require("../services/auditService");

// RBAC
const requireRole = (...allowedRoles) => {

    return async (req, res, next) => {

        if (!req.authUser) {
            await logAudit({
                req,
                action: "ACCESS_BLOCKED_UNAUTHENTICATED",
                targetType: "Route",
                targetId: req.originalUrl,
                outcome: "BLOCKED",
                details: `Unauthenticated access attempt to ${req.method} ${req.originalUrl}`
            });

            return res.status(401).render("error", {
                statusCode: 401,
                title: "Authentication Required",
                message: "Please log in to access this page."
            });
        }

        if (!allowedRoles.includes(req.authUser.role)) {
            await logAudit({
                req,
                action: "ACCESS_BLOCKED_FORBIDDEN",
                targetType: "Route",
                targetId: req.originalUrl,
                outcome: "BLOCKED",
                details: `Role ${req.authUser.role} denied access to ${req.method} ${req.originalUrl} (allowed: ${allowedRoles.join(", ")})`
            });

            return res.status(403).render("error", {
                statusCode: 403,
                title: "Access Denied",
                message: "You do not have permission to access this resource."
            });
        }

        return next();
    };
};

// RESOURCE OWNERSHIP CHECK
const isOwner = (user, resourceOwnerId) => {

    if (!user?._id || !resourceOwnerId) {
        return false;
    }

    return String(user._id) === String(resourceOwnerId);
};

// MODERATOR COMMUNITY SCOPE CHECK
const canModerateCommunity = async (
    user,
    communityName
) => {

    if (!user || user.isBanned) {
        return false;
    }

    // Admins can moderate all communities.

    if (user.role === "Admin") {
        return true;
    }

    // Students do not have moderation privileges.

    if (user.role !== "Moderator") {
        return false;
    }

    if (typeof communityName !== "string") {
        return false;
    }

    // Handle legacy community names containing "a/".

    const normalizedName =
        communityName.replace(/^a\//, "");

    const communities = await Community.find({
        community_name: {
            $in: [
                normalizedName,
                `a/${normalizedName}`
            ]
        }
    })
        .select("_id")
        .lean();

    // Deny access if the community cannot be
    // identified unambiguously.

    if (communities.length !== 1) {
        return false;
    }

    const community = communities[0];

    const managedCommunities =
        user.managedCommunities || [];

    return managedCommunities.some(
        id => String(id) === String(community._id)
    );
};

// EDIT PERMISSION
const canEditContent = (user, ownerId) => {

    if (!user || user.isBanned) {
        return false;
    }

    return isOwner(user, ownerId);
};

// DELETE PERMISSION
const canDeleteContent = async (
    user,
    ownerId,
    communityName
) => {

    if (!user || user.isBanned) {
        return false;
    }

    // All users can delete their own content.

    if (isOwner(user, ownerId)) {
        return true;
    }

    // Otherwise, check moderation privileges.

    return canModerateCommunity(
        user,
        communityName
    );
};

module.exports = {
    requireRole,
    isOwner,
    canModerateCommunity,
    canEditContent,
    canDeleteContent
};