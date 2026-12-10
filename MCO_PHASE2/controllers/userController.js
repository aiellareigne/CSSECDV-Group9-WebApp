const express = require('express'); // Require express
const bcrypt = require("bcrypt");
const userModel = require("../models/User");
const { validationResult } = require("express-validator");

// Create a router instance
const router = express.Router(); // This line was missing

// Get user by ID
router.get('/user/:id', async (req, res) => {
    try {
        const user = await userModel.getById(req.params.id); // Use userModel instead of User
        if (!user) {
            return res.status(404).send('User not found');
        }
        res.render('profile', { user }); // Render the profile page with user data
    } catch (err) {
        console.error(err);
        res.status(500).send('Internal Server Error');
    }
});

// Get user by email
router.get('/user/email/:email', async (req, res) => {
    try {
        const user = await userModel.getOne({ email: req.params.email }); // Use userModel instead of User
        if (!user) {
            return res.status(404).send('User not found');
        }
        res.render('profile', { user }); // Render the profile page with user data
    } catch (err) {
        console.error(err);
        res.status(500).send('Internal Server Error');
    }
});


// Register User
exports.registerUser = async (req, res) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        const messages = errors.array().map((item) => item.msg);
        return res.render("register", { error_msg: messages.join(" "), formData: req.body });
    }

    const email = req.body.email.toLowerCase().trim();
    const { password, confirmPassword, agreement } = req.body;

    if (agreement !== "true") {  // Checking user input (string)
        return res.render("register", { error_msg: "You must accept the terms and conditions.", formData: req.body });
    }

    // Ensure password and confirm password match
    if (password !== confirmPassword) {
        return res.render("register", { error_msg: "Passwords do not match.", formData: req.body });
    }

    try {
        const existingUser = await userModel.getOne({ email });
        if (existingUser) {
            return res.render("register", { error_msg: "User already exists. Please login.", formData: req.body });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = await userModel.createUser({ email, password: hashedPassword, agreement: true })

        // Store user in session to keep them logged in
        req.session.user = newUser._id;
        req.session.name = newUser.user_name; // If you have a name field

        return res.redirect("/profile"); // Redirect to the profile page

    } catch (err) {
        console.error("Error in registration:", err);
        return res.render("register", { error_msg: "Something went wrong. Please try again.", formData: req.body });
    }
};


// Login User
exports.loginUser = async (req, res) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.render("login", { error_msg: errors.array().map(e => e.msg).join(" ") });
    }

    const email = req.body.email.toLowerCase().trim();
    const { password } = req.body;

    try {
        const user = await userModel.getOne({ email });
        if (!user) {
            return res.render("login", { error_msg: "No registered user with that email. Please register." });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.render("login", { error_msg: "Incorrect password. Please try again." });
        }

        req.session.user = user._id;
        req.session.name = user.user_name;

        return res.redirect("/");
    } catch (err) {
        console.error("Error in login:", err);
        return res.render("login", { error_msg: "Something went wrong. Please try again." });
    }
};

// Logout User
exports.logoutUser = (req, res) => {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    req.session.destroy((err) => {
        if (err) {
            console.error("Error during logout:", err);
            req.flash("error_msg", "Logout failed. Please try again.");
            return res.redirect("/login"); // If logout fails, redirect to home instead
        }
        res.clearCookie("connect.sid");
        return res.redirect("/login");
    });
};

