const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({

    // ==================================================
    // PROFILE INFORMATION
    // ==================================================

    user_name: {
        type: String,
        required: true,
        default: "New User"
    },

    user_pfp: {
        type: String,
        default: "/pictures/defaultprofile.jpg"
    },

    user_desc: {
        type: String,
        default: "No description yet."
    },

    date_join: {
        type: Date,
        default: () => new Date().setHours(0, 0, 0, 0)
    },

    // ==================================================
    // ACCOUNT CREDENTIALS
    // ==================================================

    email: {
        type: String,
        required: true,
        unique: true
    },

    password: {
        type: String,
        required: true,
        minlength: 8,
        select: false
    },

    // ==================================================
    // ROLE-BASED ACCESS CONTROL (R2)
    // ==================================================

    role: {
        type: String,
        enum: ["Admin", "Moderator", "Student"],
        default: "Student",
        required: true
    },

    managedCommunities: {
        type: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: "Community"
        }],
        default: []
    },

    isBanned: {
        type: Boolean,
        default: false
    },

    // ==================================================
    // SESSION INVALIDATION (R6)
    // ==================================================

    sessionVersion: {
        type: Number,
        default: 0,
        min: 0
    },

    // ==================================================
    // PASSWORD HISTORY (2.1.10)
    // ==================================================

    passwordHistory: {
        type: [String],
        default: [],
        select: false
    },

    // ==================================================
    // MINIMUM PASSWORD AGE (2.1.11)
    // ==================================================

    passwordChangedAt: {
        type: Date,
        default: Date.now
    },

    // ==================================================
    // ACCOUNT LOCKOUT (2.1.8)
    // ==================================================

    failedLoginAttempts: {
        type: Number,
        default: 0,
        min: 0
    },

    lockUntil: {
        type: Date,
        default: null
    },

    // ==================================================
    // LOGIN ACTIVITY (2.1.12)
    // ==================================================

    lastSuccessfulLogin: {
        type: Date,
        default: null
    },

    lastFailedLogin: {
        type: Date,
        default: null
    },

    // ==================================================
    // ACCOUNT RECOVERY (2.1.9)
    // ==================================================

    securityQuestion: {
        type: String,
        default: null,
        select: false
    },

    securityAnswerHash: {
        type: String,
        default: null,
        select: false
    }

});

const User = mongoose.model("User", UserSchema);

module.exports = User;