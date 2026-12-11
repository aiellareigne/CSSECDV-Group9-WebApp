const session = require("express-session");

const configureSession = () => {

    return session({
        secret: process.env.SESSION_SECRET,

        resave: false,

        saveUninitialized: false,

        rolling: true,

        cookie: {
            httpOnly: true,
            secure: false,
            sameSite: "lax",
            maxAge: 30 * 60 * 1000
        }
    });
};

module.exports = configureSession;