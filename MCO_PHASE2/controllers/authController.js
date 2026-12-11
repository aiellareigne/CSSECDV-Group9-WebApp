const {
    validatePassword,
    hashPassword,
    verifyPassword
} = require("../services/passwordService");

const User = require("../models/User");

const MAX_LOGIN_ATTEMPTS = 5;

const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

const INVALID_CREDENTIALS =
    "Invalid credentials. Please try again.";

// ==================================================
// SHOW LOGIN PAGE
// ==================================================

const showLogin = (req, res) => {

    if (req.session.user) {
        return res.redirect("/profile");
    }

    return res.render("loginpage", {
        passwordChanged:
            req.query.passwordChanged === "true"
    });
};

// ==================================================
// LOGIN
// ==================================================

const login = async (req, res) => {

    const rejectLogin = (
        message = INVALID_CREDENTIALS,
        status = 401
    ) => {
        return res.status(status).render("loginpage", {
            error: message
        });
    };

    try {

        const { email, password } = req.body || {};

        // ==================================================
        // 1. VALIDATE INPUT
        // ==================================================

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            email.length > 254 ||
            !password ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).render("loginpage", {
                error: INVALID_CREDENTIALS
            });
        }

        // Retry if another login request modifies
        // the account at the same time.

        for (let retry = 0; retry < 5; retry++) {

            // ==================================================
            // 2. RETRIEVE USER
            // ==================================================

            const user = await User.findOne({ email })
                .select("+password");

            if (!user) {
                return rejectLogin();
            }

            const now = new Date();

            // Conditional filter to prevent concurrent requests
            // from overwriting each other's login counters.

            const accountFilter = {
                _id: user._id,
                password: user.password,
                sessionVersion: user.sessionVersion,
                failedLoginAttempts: user.failedLoginAttempts,
                lockUntil: user.lockUntil,
                isBanned: false
            };

            // ==================================================
            // 3. CHECK IF ACCOUNT IS BANNED
            // ==================================================

            if (user.isBanned) {
                return rejectLogin();
            }

            // ==================================================
            // 4. CHECK TEMPORARY ACCOUNT LOCKOUT
            // ==================================================

            if (user.lockUntil && user.lockUntil > now) {

                await User.updateOne(
                    accountFilter,
                    {
                        $set: {
                            lastFailedLogin: now
                        }
                    }
                );

                // Calculate remaining lockout duration.

                const remainingMinutes = Math.max(
                    1,
                    Math.ceil(
                        (user.lockUntil.getTime() - Date.now()) / 60000
                    )
                );

                return rejectLogin(
                    `Your account is temporarily locked. Please try again in ${remainingMinutes} minute(s).`,
                    429
                );
            }

            // If a previous lockout has expired,
            // start counting failed attempts from zero.

            const expiredLockout =
                user.lockUntil &&
                user.lockUntil <= now;

            const failedAttempts = expiredLockout
                ? 0
                : user.failedLoginAttempts;

            // ==================================================
            // 5. VERIFY PASSWORD
            // ==================================================

            const isPasswordValid = await verifyPassword(
                password,
                user.password
            );

            // ==================================================
            // 6. HANDLE INCORRECT PASSWORD
            // ==================================================

            if (!isPasswordValid) {

                const nextAttempts = failedAttempts + 1;

                const lockUntil =
                    nextAttempts >= MAX_LOGIN_ATTEMPTS
                        ? new Date(
                            Date.now() + LOCKOUT_DURATION_MS
                        )
                        : null;

                const result = await User.updateOne(
                    accountFilter,
                    {
                        $set: {
                            failedLoginAttempts: nextAttempts,
                            lockUntil,
                            lastFailedLogin: new Date()
                        }
                    }
                );

                if (result.matchedCount !== 1) {
                    continue;
                }

                // Notify user immediately when the account
                // becomes temporarily locked.

                if (lockUntil) {
                    return rejectLogin(
                        `Your account has been temporarily locked for ${LOCKOUT_DURATION_MS / 60000} minutes due to multiple failed login attempts.`,
                        429
                    );
                }

                return rejectLogin();
            }

            // ==================================================
            // 7. HANDLE SUCCESSFUL LOGIN
            // ==================================================

            const previousUser = await User.findOneAndUpdate(
                accountFilter,
                {
                    $set: {
                        failedLoginAttempts: 0,
                        lockUntil: null,
                        lastSuccessfulLogin: new Date()
                    }
                },
                {
                    returnDocument: "before"
                }
            );

            if (!previousUser) {
                continue;
            }

            // ==================================================
            // 8. CREATE AUTHENTICATED SESSION
            // ==================================================

            req.session.user = {
                user_name: user.user_name,
                user_pfp: user.user_pfp,
                user_desc: user.user_desc,
                date_join: user.date_join,
                email: user.email,
                userID: user._id,
                role: user.role,
                sessionVersion: user.sessionVersion
            };

            // ==================================================
            // 9. STORE PREVIOUS LOGIN ACTIVITY
            // ==================================================

            req.session.loginActivity = {
                lastSuccessfulLogin:
                    previousUser.lastSuccessfulLogin,

                lastFailedLogin:
                    previousUser.lastFailedLogin
            };

            return res.redirect("/profile");
        }

        // Fail securely if concurrent updates
        // prevent authentication from completing.

        return res.status(503).render("loginpage", {
            error: "Unable to log in. Please try again."
        });

    } catch (error) {

        console.error("Login failed:", error.name);

        return res.status(500).render("loginpage", {
            error: "Unable to log in. Please try again."
        });
    }
};

// ==================================================
// SHOW REGISTRATION PAGE
// ==================================================

const showRegister = (req, res) => {

    if (req.session.user) {
        return res.redirect("/profile");
    }

    return res.render("registerpage");
};

// ==================================================
// REGISTER - PUBLIC REGISTRATION
// ==================================================

const register = async (req, res) => {

    try {

        // Allow only expected registration fields.

        const {
            agreement,
            email,
            password,
            confirmPassword
        } = req.body || {};

        // Validate input types.

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            typeof confirmPassword !== "string"
        ) {
            return res.status(400).render("registerpage", {
                error: "Invalid registration details."
            });
        }

        // Validate email format.

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (
            email.length > 254 ||
            !emailPattern.test(email)
        ) {
            return res.status(400).render("registerpage", {
                error: "Please enter a valid email address."
            });
        }

        // Verify matching passwords.

        if (password !== confirmPassword) {
            return res.status(400).render("registerpage", {
                error: "Passwords do not match."
            });
        }

        // Validate password strength.

        const passwordValidation = validatePassword(password);

        if (!passwordValidation.valid) {
            return res.status(400).render("registerpage", {
                error: passwordValidation.errors.join(" ")
            });
        }

        // Verify acceptance of terms and conditions.

        if (agreement !== "true") {
            return res.status(400).render("registerpage", {
                error: "You must accept the terms and conditions."
            });
        }

        // Hash the password.

        const hashedPassword = await hashPassword(password);

        // Public registration MUST create Students only.
        // Never accept security-related fields from req.body.

        const newUser = new User({
            email: email,
            password: hashedPassword,
            role: "Student",
            managedCommunities: [],
            isBanned: false,
            sessionVersion: 0
        });

        await newUser.save();

        // Create the authenticated session.

        req.session.user = {
            user_name: newUser.user_name,
            user_pfp: newUser.user_pfp,
            user_desc: newUser.user_desc,
            date_join: newUser.date_join,
            email: newUser.email,
            userID: newUser._id,
            role: newUser.role,
            sessionVersion: newUser.sessionVersion
        };

        return res.redirect("/profile");

    } catch (error) {

        // Handle duplicate registration.

        if (error.code === 11000) {
            return res.status(409).render("registerpage", {
                error: "Unable to register with this email."
            });
        }

        console.error("Registration error:", error.name);

        return res.status(500).render("registerpage", {
            error: "An unexpected error occurred."
        });
    }
};

// ==================================================
// LOGOUT
// ==================================================

const logout = (req, res) => {

    req.session.destroy(() => {

        res.clearCookie("connect.sid");

        res.clearCookie("sessionId");

        return res.redirect("/");
    });
};

// ==================================================
// EXPORT CONTROLLER FUNCTIONS
// ==================================================

module.exports = {
    showLogin,
    login,
    showRegister,
    register,
    logout
};