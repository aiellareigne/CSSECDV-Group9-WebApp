// ==================================================
// This script tests RBAC, resources ownership, and community scope for moderator roles 
// ==================================================

const { test } = require("node:test");
const mongoose = require("mongoose");
const AuditLog = require("../models/AuditLog");
const Community = require("../models/Community");
const assert = require("node:assert/strict");

const {
    isOwner,
    canEditContent,
    canDeleteContent,
    canModerateCommunity,
    requireRole
} = require("../middleware/authorization");

const student = {
    _id: "507f1f77bcf86cd799439011",
    role: "Student",
    isBanned: false
};

const admin = {
    _id: "507f1f77bcf86cd799439013",
    role: "Admin",
    isBanned: false
};

const bannedUser = {
    _id: "507f1f77bcf86cd799439011",
    role: "Student",
    isBanned: true
};

// ==================================================
// OWNERSHIP TESTS
// ==================================================

test("User is recognized as resource owner", () => {

    assert.equal(
        isOwner(student, "507f1f77bcf86cd799439011"),
        true
    );
});

test("User is not owner of another user's resource", () => {

    assert.equal(
        isOwner(student, "507f1f77bcf86cd799439012"),
        false
    );
});

test("Student can edit own content", () => {

    assert.equal(
        canEditContent(student, "507f1f77bcf86cd799439011"),
        true
    );
});

test("Student cannot edit another user's content", () => {

    assert.equal(
        canEditContent(student, "507f1f77bcf86cd799439012"),
        false
    );
});

test("Admin cannot edit another user's content", () => {

    assert.equal(
        canEditContent(admin, "507f1f77bcf86cd799439011"),
        false
    );
});

test("Banned user cannot edit content", () => {

    assert.equal(
        canEditContent(bannedUser, "507f1f77bcf86cd799439011"),
        false
    );
});

// ==================================================
// DELETION TESTS
// ==================================================

test("Student can delete own content", async () => {

    assert.equal(
        await canDeleteContent(
            student,
            "507f1f77bcf86cd799439011",
            "Computer Studies"
        ),
        true
    );
});

test("Student cannot delete another user's content", async () => {

    assert.equal(
        await canDeleteContent(
            student,
            "507f1f77bcf86cd799439012",
            "Computer Studies"
        ),
        false
    );
});

test("Admin can delete another user's content", async () => {

    assert.equal(
        await canDeleteContent(
            admin,
            "507f1f77bcf86cd799439011",
            "Engineering"
        ),
        true
    );
});

test("Banned user cannot delete content", async () => {

    assert.equal(
        await canDeleteContent(
            bannedUser,
            "507f1f77bcf86cd799439011",
            "Computer Studies"
        ),
        false
    );
});

// ==================================================
// MODERATION TESTS
// ==================================================

test("Admin can moderate all communities", async () => {

    assert.equal(
        await canModerateCommunity(
            admin,
            "Engineering"
        ),
        true
    );
});

test("Student cannot moderate communities", async () => {

    assert.equal(
        await canModerateCommunity(
            student,
            "Computer Studies"
        ),
        false
    );
});

// ==================================================
// ROLE-BASED ACCESS CONTROL TESTS
// ==================================================

const simulateRoleCheck = async (t, user, allowedRoles) => {
    let statusCode = 200;
    let allowed = false;
    let rendered;

    // Keep the actual audit service, but intercept its database write.
    // The mock is automatically restored at the end of this test.
    const writes = t.mock.method(AuditLog, "create", async (data) => {
        const entry = new AuditLog(data);
        await entry.validate();
        return entry;
    });

    const req = {
        authUser: user,
        session: {},
        method: "GET",
        originalUrl: "/admin/users",
        ip: "127.0.0.1",
        headers: {}
    };
    const res = {
        status(code) { statusCode = code; return this; },
        render(view, locals) { rendered = { view, locals }; return this; }
    };

    await requireRole(...allowedRoles)(req, res, () => {
        allowed = true;
    });

    return { statusCode, allowed, rendered, writes: writes.mock.calls };
};

test("Admin can access Admin routes", async (t) => {
    const result = await simulateRoleCheck(t, admin, ["Admin"]);
    assert.equal(result.allowed, true);
    assert.equal(result.statusCode, 200);
    assert.equal(result.writes.length, 0);
});

test("Student cannot access Admin routes", async (t) => {
    const result = await simulateRoleCheck(t, student, ["Admin"]);
    assert.equal(result.statusCode, 403);
    assert.equal(result.allowed, false);
    assert.equal(result.rendered.view, "error");
    assert.equal(result.rendered.locals.statusCode, 403);
    assert.equal(result.writes.length, 1);
    const entry = await result.writes[0].result;
    assert.equal(entry.action, "ACCESS_BLOCKED_FORBIDDEN");
    assert.equal(entry.outcome, "BLOCKED");
    assert.equal(String(entry.actorId), student._id);
});

test("Unauthenticated user is denied access", async (t) => {
    const result = await simulateRoleCheck(t, undefined, ["Admin"]);
    assert.equal(result.statusCode, 401);
    assert.equal(result.allowed, false);
    assert.equal(result.rendered.view, "error");
    assert.equal(result.rendered.locals.statusCode, 401);
    assert.equal(result.writes.length, 1);
    const entry = await result.writes[0].result;
    assert.equal(entry.action, "ACCESS_BLOCKED_UNAUTHENTICATED");
    assert.equal(entry.outcome, "BLOCKED");
    assert.equal(entry.actorId, null);
});

// Moderator scope: simulate only the database lookup, not authorization.
const ccsId = new mongoose.Types.ObjectId();
const engineeringId = new mongoose.Types.ObjectId();
const moderator = {
    _id: new mongoose.Types.ObjectId(),
    role: "Moderator", isBanned: false,
    managedCommunities: [ccsId]
};
function mockCommunities(t, rows) {
    return t.mock.method(Community, "find", () => ({
        select() { return this; },
        async lean() { return rows; }
    }));
}
test("Moderator can delete another user's content in assigned community", async (t) => {
    const lookup = mockCommunities(t, [{ _id: ccsId }]);
    assert.equal(await canDeleteContent(moderator, student._id, "a/Computer Studies"), true);
    assert.deepEqual(lookup.mock.calls[0].arguments[0], {
        community_name: { $in: ["Computer Studies", "a/Computer Studies"] }
    });
});
test("Moderator cannot delete another user's content outside assigned community", async (t) => {
    mockCommunities(t, [{ _id: engineeringId }]);
    assert.equal(await canDeleteContent(moderator, student._id, "Engineering"), false);
});
test("Moderator cannot edit another user's content", () => {
    assert.equal(canEditContent(moderator, student._id), false);
});
test("Moderator is denied when community lookup is ambiguous", async (t) => {
    mockCommunities(t, [{ _id: ccsId }, { _id: engineeringId }]);
    assert.equal(await canModerateCommunity(moderator, "Computer Studies"), false);
});
