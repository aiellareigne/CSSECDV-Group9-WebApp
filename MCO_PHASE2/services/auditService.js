const AuditLog = require("../models/AuditLog");

const getClientIp = (req) => {
    if (!req) {
        return "unknown";
    }
    const forwarded = req.headers?.["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
        return forwarded.split(",")[0].trim();
    }
    return req.ip || req.socket?.remoteAddress || "unknown";
};

const logAudit = async ({
    req = null,
    actor = null,
    action,
    targetType = "System",
    targetId = null,
    outcome = "SUCCESS",
    details = ""
}) => {
    try {
        const resolvedActor =
            actor ||
            req?.authUser ||
            req?.session?.user ||
            null;

        const actorId =
            resolvedActor?._id ||
            resolvedActor?.userID ||
            null;

        const actorUsername =
            resolvedActor?.user_name ||
            "Anonymous";

        const actorRole =
            resolvedActor?.role ||
            "Anonymous";

        await AuditLog.create({
            timestamp: new Date(),
            actorId: actorId || null,
            actorUsername: String(actorUsername),
            actorRole: ["Admin", "Moderator", "Student", "Anonymous", "System"].includes(actorRole)
                ? actorRole
                : "Anonymous",
            action: String(action || "UNKNOWN_EVENT"),
            targetType: String(targetType || "System"),
            targetId: targetId ? String(targetId) : null,
            outcome: ["SUCCESS", "FAILURE", "BLOCKED"].includes(outcome)
                ? outcome
                : "SUCCESS",
            ipAddress: getClientIp(req),
            details: typeof details === "string" ? details.slice(0, 1000) : ""
        });
    } catch (err) {
        // Never crash primary user flows if audit logging encounters a transient DB issue
        console.error("Audit log write failed:", err.name);
    }
};

module.exports = {
    logAudit
};