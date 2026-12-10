const bcrypt = require("bcrypt");

// ==================================================
// PASSWORD CONFIGURATION
// ==================================================

const SALT_ROUNDS = 12;
const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_BYTES = 72;

// ==================================================
// VALIDATE PASSWORD STRENGTH
// ==================================================

const validatePassword = (password) => {

    const errors = [];

    if (typeof password !== "string") {
        return {
            valid: false,
            errors: ["Password must be a string."]
        };
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
        errors.push(
            "Password must contain at least 12 characters."
        );
    }

    if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
        errors.push(
            "Password must not exceed 72 bytes."
        );
    }

    if (!/[A-Z]/.test(password)) {
        errors.push(
            "Password must contain an uppercase letter."
        );
    }

    if (!/[a-z]/.test(password)) {
        errors.push(
            "Password must contain a lowercase letter."
        );
    }

    if (!/[0-9]/.test(password)) {
        errors.push(
            "Password must contain a number."
        );
    }

    if (!/[^a-zA-Z0-9\s]/.test(password)) {
        errors.push(
            "Password must contain a special character."
        );
    }

    return {
        valid: errors.length === 0,
        errors
    };
};

// ==================================================
// HASH PASSWORD
// ==================================================

const hashPassword = async (password) => {

    const validation = validatePassword(password);

    if (!validation.valid) {
        throw new Error(validation.errors.join(" "));
    }

    return await bcrypt.hash(password, SALT_ROUNDS);
};

// ==================================================
// VERIFY PASSWORD
// ==================================================

const verifyPassword = async (password, hashedPassword) => {

    if (
        typeof password !== "string" ||
        typeof hashedPassword !== "string" ||
        Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES
    ) {
        return false;
    }

    return await bcrypt.compare(
        password,
        hashedPassword
    );
};

// ==================================================
// EXPORT SERVICE FUNCTIONS
// ==================================================

module.exports = {
    validatePassword,
    hashPassword,
    verifyPassword
};