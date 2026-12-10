const bcrypt = require("bcrypt");
const User = require("../models/User");

// ==================================================
// SHOW LOGIN PAGE
// ==================================================

const showLogin = (req, res) => {
    if (req.session.user) {
        return res.redirect("/profile");
    }

    return res.render("loginpage");
};

// ==================================================
// LOGIN
// ==================================================

const login = async (req, res) => {
    const { email, password } = req.body;

    try {
        const user = await User.findOne({ email });

        if (!user) {
            return res.render("loginpage", {
                error: "Invalid credentials. Please try again."
            });
        }

        const isPasswordValid = await bcrypt.compare(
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
            userID: user._id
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
// REGISTER
// ==================================================

const register = async (req, res) => {
    const {
        agreement,
        email,
        password,
        confirmPassword
    } = req.body;

    try {
        // Verify matching passwords.

        if (password !== confirmPassword) {
            return res.render("registerpage", {
                error: "Passwords do not match."
            });
        }

        // Verify acceptance of terms and conditions.

        if (agreement !== "true") {
            return res.render("registerpage", {
                error: "You must accept the terms and conditions."
            });
        }

        // Hash the password.

        const hashedPassword = await bcrypt.hash(password, 10);

        // Create the user.

        const newUser = new User({
            email,
            password: hashedPassword
        });

        await newUser.save();

        // Create the authenticated session.

        req.session.user = {
            user_name: newUser.user_name,
            user_pfp: newUser.user_pfp,
            user_desc: newUser.user_desc,
            date_join: newUser.date_join,
            email: newUser.email,
            userID: newUser._id
        };

        return res.redirect("/profile");

    } catch (error) {

        // Handle duplicate email addresses.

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