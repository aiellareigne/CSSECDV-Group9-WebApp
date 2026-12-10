const session = require("express-session");

// ==================================================
// SESSION CONFIGURATION
// ==================================================

const configureSession = () => {

    return session({
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false
    });

};

module.exports = configureSession;