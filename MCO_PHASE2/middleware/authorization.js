// ROLE BASED ACCESS CONTROL

const requireRole = (...allowedRoles) => {

    return (req, res, next) => {

        // Ensure authentication middleware has run.

        if (!req.authUser) {
            return res.status(401).send(
                "Authentication required."
            );
        }

        // Check the user's current role.

        if (!allowedRoles.includes(req.authUser.role)) {
            return res.status(403).send(
                "Access denied."
            );
        }

        return next();
    };
};

module.exports = {
    requireRole
};