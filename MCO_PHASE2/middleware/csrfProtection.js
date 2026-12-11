const crypto = require("node:crypto");

// Cross-Site Request Recoery Protection
const csrfProtection = (req, res, next) => {

    // Generate a token for the current session.

    if (!req.session.csrfToken) {
        req.session.csrfToken =
            crypto.randomBytes(32).toString("hex");
    }

    // Make the token available to Handlebars.

    res.locals.globalCsrfToken = req.session.csrfToken;

    // Requests that should not modify data.

    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
        return next();
    }

    // Retrieve the submitted token.

    const submittedToken =
        req.body?._csrf ||
        req.get("X-CSRF-Token");

    const sessionToken = req.session.csrfToken;

    // Reject missing or invalid tokens.

    if (
        typeof submittedToken !== "string" ||
        !/^[a-f0-9]{64}$/.test(submittedToken)
    ) {
        return res.status(403).send(
            "Invalid or missing CSRF token."
        );
    }

    // Compare the submitted token with the session token.

    const valid = crypto.timingSafeEqual(
        Buffer.from(submittedToken, "hex"),
        Buffer.from(sessionToken, "hex")
    );

    if (!valid) {
        return res.status(403).send(
            "Invalid or missing CSRF token."
        );
    }

    return next();
};

module.exports = {
    csrfProtection
};