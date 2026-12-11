// NOSQL Injection Protection

const containsInvalidKeys = (input) => {

    if (input === null || typeof input !== "object") {
        return false;
    }

    for (const key of Object.keys(input)) {

        if (
            key.startsWith("$") ||
            key.includes(".") ||
            key === "__proto__" ||
            key === "constructor" ||
            key === "prototype"
        ) {
            return true;
        }

        if (containsInvalidKeys(input[key])) {
            return true;
        }
    }

    return false;
};

const validateInput = (req, res, next) => {

    if (
        containsInvalidKeys(req.body) ||
        containsInvalidKeys(req.query) ||
        containsInvalidKeys(req.params)
    ) {
        return res.status(400).send(
            "Invalid request input."
        );
    }

    return next();
};

module.exports = {
    validateInput
};