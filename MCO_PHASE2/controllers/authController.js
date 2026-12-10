const {
    validatePassword,
    hashPassword,
    verifyPassword
} = require("../services/passwordService");
const User = require("../models/User");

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
    const { email, password } = req.body;

    try {

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).render("loginpage", {
                error: "Invalid credentials. Please try again."
            });
        }

        const user = await User.findOne({ email }).select("+password");

        if (!user) {
            return res.render("loginpage", {
                error: "Invalid credentials. Please try again."
            });
        }

        const isPasswordValid = await verifyPassword(
            password,
            user.password
        );

        if (!isPasswordValid) {
            return res.render("loginpage", {
                error: "Invalid credentials. Please try again."
            });
        }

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

        return res.redirect("/profile");

    } catch (error) {
        console.error("Login error:", error.name);

        return res.status(500).send("Error logging in.");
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