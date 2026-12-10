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
        minlength: 8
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
    }

});

const User = mongoose.model("User", UserSchema);

module.exports = User;