const User = require("../models/User");
const { logAudit } = require("../services/auditService");

const {
    validatePassword,
    hashPassword,
    verifyPassword,
    isPasswordReused,
    checkPasswordAge,
    PASSWORD_HISTORY_LIMIT
} = require("../services/passwordService");

// ==================================================
// SHOW CHANGE PASSWORD PAGE
// ==================================================

const showChangePassword = (req, res) => {

    return res.render("changepasswordpage", {
        user: req.session.user
    });
};

// ==================================================
// CHANGE PASSWORD
// ==================================================

const changePassword = async (req, res) => {

    const reject = (error, status = 400) => {
        return res.status(status).render(
            "changepasswordpage",
            {
                user: req.session.user,
                error
            }
        );
    };

    try {

        const {
            currentPassword,
            newPassword,
            confirmPassword
        } = req.body || {};

        // Validate input types.

        if (
            typeof currentPassword !== "string" ||
            typeof newPassword !== "string" ||
            typeof confirmPassword !== "string"
        ) {
            return reject(
                "Invalid password information."
            );
        }

        if (
            !currentPassword ||
            Buffer.byteLength(
                currentPassword,
                "utf8"
            ) > 72
        ) {
            return reject(
                "Invalid current password."
            );
        }

        // Retrieve authenticated account

        const user = await User.findById(
            req.session.user.userID
        ).select("+password +passwordHistory");

        if (!user || user.isBanned) {
            return reject(
                "Unable to perform this operation.",
                403
            );
        }

        // Re-authenticate user

        const currentPasswordValid =
            await verifyPassword(
                currentPassword,
                user.password
            );

        if (!currentPasswordValid) {
            await logAudit({
                req,
                action: "PASSWORD_CHANGE_FAILED",
                targetType: "User",
                targetId: user._id,
                outcome: "FAILURE",
                details: "Incorrect current password provided during password change."
            });

            return reject(
                "Current password is incorrect.",
                403
            );
        }

        // Verify password confirmation

        if (newPassword !== confirmPassword) {
            return reject(
                "New passwords do not match."
            );
        }

        // Validate password strength

        const validation =
            validatePassword(newPassword);

        if (!validation.valid) {
            return reject(
                validation.errors.join(" ")
            );
        }

        // Enforce minimum password age

        const passwordAge = checkPasswordAge(
            user.passwordChangedAt
        );

        if (!passwordAge.allowed) {

            if (passwordAge.remainingHours === null) {
                return reject(
                    "Unable to verify password age.",
                    403
                );
            }

            return reject(
                `You must wait approximately ` +
                `${passwordAge.remainingHours} ` +
                `hour(s) before changing your password.`,
                403
            );
        }

        // Prevent password reuse

        const reused = await isPasswordReused(
            newPassword,
            user.password,
            user.passwordHistory
        );

        if (reused) {
            return reject(
                "You cannot reuse your current or previously used passwords."
            );
        }

        // Hash the new password.

        const newHash = await hashPassword(
            newPassword
        );

        // Preserve the five most recent previous hashes.

        const passwordHistory = [
            user.password,
            ...user.passwordHistory
        ].slice(0, PASSWORD_HISTORY_LIMIT);

        // Update password and invalidate older sessions.

        const updatedUser =
            await User.findOneAndUpdate(
                {
                    _id: user._id,
                    password: user.password,
                    sessionVersion: user.sessionVersion,
                    isBanned: false
                },
                {
                    $set: {
                        password: newHash,
                        passwordHistory,
                        passwordChangedAt: new Date()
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
            return reject(
                "Your account changed during this request. Please try again.",
                409
            );
        }

        await logAudit({
            req,
            action: "PASSWORD_CHANGED",
            targetType: "User",
            targetId: user._id,
            outcome: "SUCCESS",
            details: `Password successfully updated for ${req.session.user.user_name}`
        });

        // Destroy the current authenticated session.

        return req.session.destroy((error) => {

            res.clearCookie("connect.sid");
            res.clearCookie("sessionId");

            if (error) {

                console.error(
                    "Session destruction failed:",
                    error.name
                );

                return res.status(500).render("error", {
                    statusCode: 500,
                    title: "Server Error",
                    message: "Password changed. Please log in again."
                });
            }

            return res.redirect(
                "/login?passwordChanged=true"
            );
        });

    } catch (error) {

        console.error(
            "Password change failed:",
            error.name
        );

        return res.status(500).render("error", {
            statusCode: 500,
            title: "Server Error",
            message: "Unable to change password."
        });
    }
};

// ==================================================
// EXPORT CONTROLLER FUNCTIONS
// ==================================================

module.exports = {
    showChangePassword,
    changePassword
};