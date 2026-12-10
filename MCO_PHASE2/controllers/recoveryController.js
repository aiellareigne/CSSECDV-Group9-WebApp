const crypto = require("node:crypto");
const User = require("../models/User");

const {
    validatePassword,
    hashPassword,
    verifyPassword,
    isPasswordReused,
    checkPasswordAge,
    PASSWORD_HISTORY_LIMIT
} = require("../services/passwordService");

const {
    validateSecurityQuestion,
    validateSecurityAnswer,
    hashSecurityAnswer,
    verifySecurityAnswer
} = require("../services/recoveryService");

// SHOW SECURITY QUESTION PAGE
const showSecurityQuestion = async (req, res) => {

    try {

        const user = await User.findById(
            req.session.user.userID
        ).select("+securityQuestion");

        if (!user || user.isBanned) {
            return res.status(403).send("Access denied.");
        }

        // Create a CSRF token for this form.

        if (!req.session.recoveryCsrfToken) {
            req.session.recoveryCsrfToken =
                crypto.randomBytes(32).toString("hex");
        }

        return res.render("securityquestionpage", {
            user: req.session.user,
            configured: Boolean(user.securityQuestion),
            csrfToken: req.session.recoveryCsrfToken
        });

    } catch (error) {

        console.error(
            "Security question retrieval failed:",
            error.name
        );

        return res.status(500).send(
            "Unable to load security settings."
        );
    }
};

// UPDATE SECURITY QUESTION
const updateSecurityQuestion = async (req, res) => {

    const reject = (error, status = 400) => {

        return res.status(status).render(
            "securityquestionpage",
            {
                user: req.session.user,
                csrfToken: req.session.recoveryCsrfToken,
                error
            }
        );
    };

    try {

        const {
            currentPassword,
            securityQuestion,
            securityAnswer,
            confirmAnswer,
            csrfToken
        } = req.body || {};

        // Verify CSRF token.

        if (
            typeof csrfToken !== "string" ||
            !req.session.recoveryCsrfToken ||
            csrfToken !== req.session.recoveryCsrfToken
        ) {
            return reject("Invalid request.", 403);
        }

        // Reject invalid input.

        if (
            typeof currentPassword !== "string" ||
            !currentPassword ||
            Buffer.byteLength(currentPassword, "utf8") > 72
        ) {
            return reject("Invalid current password.");
        }

        if (!validateSecurityQuestion(securityQuestion)) {
            return reject(
                "Security question must contain 10–150 characters."
            );
        }

        if (securityAnswer !== confirmAnswer) {
            return reject(
                "Recovery answers do not match."
            );
        }

        // Retrieve authenticated user.

        const user = await User.findById(
            req.session.user.userID
        ).select("+password");

        if (!user || user.isBanned) {
            return reject("Access denied.", 403);
        }

        // Re-authenticate before modifying recovery settings.

        const passwordValid = await verifyPassword(
            currentPassword,
            user.password
        );

        if (!passwordValid) {
            return reject(
                "Current password is incorrect.",
                403
            );
        }

        // Hash the recovery answer.

        const answerHash = await hashSecurityAnswer(
            securityAnswer
        );

        // Save recovery settings.
        // Ensure credentials have not changed concurrently.

        const result = await User.updateOne(
            {
                _id: user._id,
                password: user.password,
                sessionVersion: req.session.user.sessionVersion,
                isBanned: false
            },
            {
                $set: {
                    securityQuestion,
                    securityAnswerHash: answerHash
                }
            },
            {
                runValidators: true
            }
        );

        if (result.matchedCount !== 1) {
            return reject(
                "Account information has changed. Please log in again.",
                409
            );
        }

        // Rotate the CSRF token.

        req.session.recoveryCsrfToken =
            crypto.randomBytes(32).toString("hex");

        return res.render("securityquestionpage", {
            user: req.session.user,
            configured: true,
            csrfToken: req.session.recoveryCsrfToken,
            success: "Security question saved successfully."
        });

    } catch (error) {

        console.error(
            "Security question update failed:",
            error.name
        );

        return reject(
            "Unable to save security question.",
            500
        );
    }
};

// SHOW FORGOT PASSWORD PAGE
const showForgotPassword = (req, res) => {

    delete req.session.passwordRecovery;

    req.session.forgotPasswordToken =
        crypto.randomBytes(32).toString("hex");

    return res.render("forgotpasswordpage", {
        csrfToken: req.session.forgotPasswordToken
    });
};

// RETRIEVE SECURITY QUESTION

const getSecurityQuestion = async (req, res) => {

    try {

        const { email, csrfToken } = req.body || {};

        delete req.session.passwordRecovery;

        const reject = (error, status = 400) => {
            return res.status(status).render(
                "forgotpasswordpage",
                {
                    error,
                    csrfToken: req.session.forgotPasswordToken
                }
            );
        };

        if (
            !req.session.forgotPasswordToken ||
            csrfToken !== req.session.forgotPasswordToken
        ) {
            return reject("Invalid request.", 403);
        }

        if (
            typeof email !== "string" ||
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
            return reject("Invalid email address.");
        }

        const user = await User.findOne({ email })
            .select("+securityQuestion");

        if (
            !user ||
            user.isBanned ||
            !user.securityQuestion
        ) {
            return reject(
                "Account recovery is unavailable."
            );
        }

        // Store the recovery account in the session.

        req.session.passwordRecovery = {
            userID: user._id.toString(),
            expiresAt: Date.now() + 10 * 60 * 1000
        };

        return res.render("resetpasswordpage", {
            securityQuestion: user.securityQuestion,
            csrfToken: req.session.forgotPasswordToken
        });

    } catch (error) {

        console.error(
            "Password recovery failed:",
            error.name
        );

        return res.status(500).send(
            "Unable to recover account."
        );
    }
};

// RESET PASSWORD 
const resetPassword = async (req, res) => {

    try {

        const recovery = req.session.passwordRecovery;

        // Check whether the recovery request is valid.

        if (
            !recovery ||
            recovery.expiresAt <= Date.now()
        ) {
            delete req.session.passwordRecovery;

            return res.redirect("/forgot-password");
        }

        const {
            securityAnswer,
            newPassword,
            confirmPassword,
            csrfToken
        } = req.body || {};

        if (
            !req.session.forgotPasswordToken ||
            csrfToken !== req.session.forgotPasswordToken
        ) {
            return res.status(403).send("Invalid request.");
        }

        // Retrieve the account and its recovery credentials.

        const user = await User.findById(
            recovery.userID
        ).select(
            "+password +passwordHistory " +
            "+securityQuestion +securityAnswerHash"
        );

        if (
            !user ||
            user.isBanned ||
            !user.securityQuestion ||
            !user.securityAnswerHash
        ) {
            delete req.session.passwordRecovery;

            return res.redirect("/forgot-password");
        }

        const reject = (error, status = 400) => {
            return res.status(status).render(
                "resetpasswordpage",
                {
                    error,
                    securityQuestion: user.securityQuestion,
                    csrfToken: req.session.forgotPasswordToken
                }
            );
        };

        // Verify the submitted security answer.

        const answerValid = await verifySecurityAnswer(
            securityAnswer,
            user.securityAnswerHash
        );

        if (!answerValid) {
            return reject(
                "Incorrect security answer.",
                403
            );
        }

        // Validate the new password.

        if (
            typeof newPassword !== "string" ||
            typeof confirmPassword !== "string"
        ) {
            return reject("Invalid password information.");
        }

        if (newPassword !== confirmPassword) {
            return reject("Passwords do not match.");
        }

        const validation = validatePassword(newPassword);

        if (!validation.valid) {
            return reject(
                validation.errors.join(" ")
            );
        }

        // Enforce minimum password age.

        const passwordAge = checkPasswordAge(
            user.passwordChangedAt
        );

        if (!passwordAge.allowed) {
            return reject(
                "Your password must be at least 24 hours old.",
                403
            );
        }

        // Prevent password reuse.

        const reused = await isPasswordReused(
            newPassword,
            user.password,
            user.passwordHistory
        );

        if (reused) {
            return reject(
                "You cannot reuse a previous password."
            );
        }

        const newHash = await hashPassword(newPassword);

        const passwordHistory = [
            user.password,
            ...user.passwordHistory
        ].slice(0, PASSWORD_HISTORY_LIMIT);

        // Update password and invalidate previous sessions.

        const result = await User.updateOne(
            {
                _id: user._id,
                password: user.password,
                securityAnswerHash: user.securityAnswerHash,
                securityQuestion: user.securityQuestion,
                sessionVersion: user.sessionVersion,
                isBanned: false
            },
            {
                $set: {
                    password: newHash,
                    passwordHistory,
                    passwordChangedAt: new Date(),
                    failedLoginAttempts: 0,
                    lockUntil: null
                },
                $inc: {
                    sessionVersion: 1
                }
            },
            {
                runValidators: true
            }
        );

        if (result.matchedCount !== 1) {
            delete req.session.passwordRecovery;

            return res.status(409).send(
                "Account information changed. Please try again."
            );
        }

        // Destroy the recovery session.

        return req.session.destroy((error) => {

            res.clearCookie("connect.sid");

            if (error) {
                return res.status(500).send(
                    "Password reset successfully. Please log in again."
                );
            }

            return res.redirect(
                "/login?passwordChanged=true"
            );
        });

    } catch (error) {

        console.error("Password reset failed:", error.message);
        console.error(error.stack);

        return res.status(500).send(
            "Unable to reset password."
        );
    }
};

module.exports = {
    showSecurityQuestion,
    updateSecurityQuestion,
    showForgotPassword,
    getSecurityQuestion,
    resetPassword
};