// ==================================================
// This script tests RBAC, resources ownership, and community scope for moderator roles 
// ==================================================

const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
    isOwner,
    canEditContent,
    canDeleteContent,
    canModerateCommunity,
    requireRole
} = require("../middleware/authorization");

const student = {
    _id: "student1",
    role: "Student",
    isBanned: false
};

const admin = {
    _id: "admin1",
    role: "Admin",
    isBanned: false
};

const bannedUser = {
    _id: "student1",
    role: "Student",
    isBanned: true
};

// ==================================================
// OWNERSHIP TESTS
// ==================================================

test("User is recognized as resource owner", () => {

    assert.equal(
        isOwner(student, "student1"),
        true
    );
});

test("User is not owner of another user's resource", () => {

    assert.equal(
        isOwner(student, "student2"),
        false
    );
});

test("Student can edit own content", () => {

    assert.equal(
        canEditContent(student, "student1"),
        true
    );
});

test("Student cannot edit another user's content", () => {

    assert.equal(
        canEditContent(student, "student2"),
        false
    );
});

test("Admin cannot edit another user's content", () => {

    assert.equal(
        canEditContent(admin, "student1"),
        false
    );
});

test("Banned user cannot edit content", () => {

    assert.equal(
        canEditContent(bannedUser, "student1"),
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
            "student1",
            "Computer Studies"
        ),
        true
    );
});

test("Student cannot delete another user's content", async () => {

    assert.equal(
        await canDeleteContent(
            student,
            "student2",
            "Computer Studies"
        ),
        false
    );
});

test("Admin can delete another user's content", async () => {

    assert.equal(
        await canDeleteContent(
            admin,
            "student1",
            "Engineering"
        ),
        true
    );
});

test("Banned user cannot delete content", async () => {

    assert.equal(
        await canDeleteContent(
            bannedUser,
            "student1",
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

const simulateRoleCheck = (user, allowedRoles) => {

    let statusCode = 200;
    let allowed = false;

    const req = {
        authUser: user
    };

    const res = {

        status(code) {
            statusCode = code;
            return this;
        },

        send() {
            return this;
        }
    };

    requireRole(...allowedRoles)(
        req,
        res,
        () => {
            allowed = true;
        }
    );

    return {
        statusCode,
        allowed
    };
};

test("Admin can access Admin routes", () => {

    const result = simulateRoleCheck(
        admin,
        ["Admin"]
    );

    assert.equal(result.allowed, true);
});

test("Student cannot access Admin routes", () => {

    const result = simulateRoleCheck(
        student,
        ["Admin"]
    );

    assert.equal(result.statusCode, 403);
    assert.equal(result.allowed, false);
});

test("Unauthenticated user is denied access", () => {

    const result = simulateRoleCheck(
        undefined,
        ["Admin"]
    );

    assert.equal(result.statusCode, 401);
    assert.equal(result.allowed, false);
});