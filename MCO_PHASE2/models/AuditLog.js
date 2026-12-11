const mongoose = require("mongoose");

const AuditLogSchema = new mongoose.Schema({
    timestamp: {
        type: Date,
        default: Date.now,
        required: true,
        immutable: true
    },
    actorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
        immutable: true
    },
    actorUsername: {
        type: String,
        default: "Anonymous",
        required: true,
        immutable: true
    },
    actorRole: {
        type: String,
        enum: ["Admin", "Moderator", "Student", "Anonymous", "System"],
        default: "Anonymous",
        required: true,
        immutable: true
    },
    action: {
        type: String,
        required: true,
        trim: true,
        immutable: true
    },
    targetType: {
        type: String,
        default: "System",
        trim: true,
        immutable: true
    },
    targetId: {
        type: String,
        default: null,
        immutable: true
    },
    outcome: {
        type: String,
        enum: ["SUCCESS", "FAILURE", "BLOCKED"],
        default: "SUCCESS",
        required: true,
        immutable: true
    },
    ipAddress: {
        type: String,
        default: "unknown",
        immutable: true
    },
    details: {
        type: String,
        default: "",
        maxlength: 1000,
        immutable: true
    }
});

AuditLogSchema.index({ timestamp: -1 });
AuditLogSchema.index({ action: 1, timestamp: -1 });
AuditLogSchema.index({ actorRole: 1, timestamp: -1 });
AuditLogSchema.index({ outcome: 1, timestamp: -1 });

// Enforce append-only / read-only audit trail
AuditLogSchema.pre(["updateOne", "updateMany", "findOneAndUpdate", "deleteOne", "deleteMany", "findOneAndDelete"], function () {
    throw new Error("AuditLog entries are strictly read-only and cannot be modified or deleted.");
});

const AuditLog = mongoose.model("AuditLog", AuditLogSchema);

module.exports = AuditLog;