// ==================================================
// This script tests password policy enforcement, hashing, and verification
// ==================================================

const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcrypt");

const {
    validatePassword,
    hashPassword,
    verifyPassword
} = require("../services/passwordService");

// ==================================================
// PASSWORD VALIDATION TESTS
// ==================================================

test("Accepts a password satisfying the policy", () => {

    const result = validatePassword("AnimoMeet123!");

    assert.equal(result.valid, true);
    assert.equal(result.errors.length, 0);
});

test("Rejects short passwords", () => {

    const result = validatePassword("Test1!");

    assert.equal(result.valid, false);
});

test("Rejects passwords without uppercase letters", () => {

    const result = validatePassword("animomeet123!");

    assert.equal(result.valid, false);
});

test("Rejects passwords without lowercase letters", () => {

    const result = validatePassword("ANIMOMEET123!");

    assert.equal(result.valid, false);
});

test("Rejects passwords without numbers", () => {

    const result = validatePassword("AnimoMeeting!");

    assert.equal(result.valid, false);
});

test("Rejects passwords without special characters", () => {

    const result = validatePassword("AnimoMeet1234");

    assert.equal(result.valid, false);
});

test("Rejects passwords exceeding 72 bytes", () => {

    const result = validatePassword(
        "Aa1!" + "a".repeat(73)
    );

    assert.equal(result.valid, false);
});

test("Rejects oversized multibyte passwords", () => {

    const result = validatePassword(
        "Aa1!" + "😀".repeat(20)
    );

    assert.equal(result.valid, false);
});

test("Rejects non-string passwords", () => {

    assert.equal(validatePassword(null).valid, false);
    assert.equal(validatePassword(123456).valid, false);
    assert.equal(validatePassword({}).valid, false);
});

// ==================================================
// PASSWORD HASHING TESTS
// ==================================================

test("Hashes passwords instead of returning plaintext", async () => {

    const password = "AnimoMeet123!";

    const hash = await hashPassword(password);

    assert.notEqual(hash, password);
});

test("Uses bcrypt cost factor 12", async () => {

    const hash = await hashPassword("AnimoMeet123!");

    assert.equal(bcrypt.getRounds(hash), 12);
});

test("Rejects hashing a weak password", async () => {

    await assert.rejects(
        hashPassword("weak")
    );
});

// ==================================================
// PASSWORD VERIFICATION TESTS
// ==================================================

test("Accepts the correct password", async () => {

    const password = "AnimoMeet123!";

    const hash = await hashPassword(password);

    const result = await verifyPassword(password, hash);

    assert.equal(result, true);
});

test("Rejects an incorrect password", async () => {

    const hash = await hashPassword("AnimoMeet123!");

    const result = await verifyPassword(
        "IncorrectPassword123!",
        hash
    );

    assert.equal(result, false);
});

test("Generates different hashes for identical passwords", async () => {

    const password = "AnimoMeet123!";

    const firstHash = await hashPassword(password);
    const secondHash = await hashPassword(password);

    assert.notEqual(firstHash, secondHash);
});

test("Verifies existing bcrypt cost factor 10 hashes", async () => {

    const password = "oldpassword";

    const oldHash = await bcrypt.hash(password, 10);

    assert.equal(
        await verifyPassword(password, oldHash),
        true
    );
});