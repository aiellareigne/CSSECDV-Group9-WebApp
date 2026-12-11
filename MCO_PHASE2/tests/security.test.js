// ==================================================
// This script test input validation and csrf application
// ==================================================

const { test } = require("node:test");
const assert = require("node:assert/strict");

const express = require("express");
const session = require("express-session");
const request = require("supertest");

const {
    validateInput
} = require("../middleware/noSqlProtection");

const {
    csrfProtection
} = require("../middleware/csrfProtection");

// ==================================================
// TEST APPLICATION
// ==================================================

const app = express();

app.use(express.json());

app.use(validateInput);

app.use(session({
    secret: "test-only-session-secret-not-for-production",
    resave: false,
    saveUninitialized: false
}));

app.use(csrfProtection);

app.get("/token", (req, res) => {

    return res.json({
        csrfToken: req.session.csrfToken
    });
});

app.post("/submit", (req, res) => {

    return res.status(200).json({
        success: true
    });
});

// ==================================================
// NOSQL INJECTION TESTS
// ==================================================

test("MongoDB operator injection is rejected", async () => {

    const response = await request(app)
        .post("/submit")
        .send({
            email: {
                $ne: null
            }
        });

    assert.equal(response.status, 400);
});

test("Nested MongoDB operator is rejected", async () => {

    const response = await request(app)
        .post("/submit")
        .send({
            data: {
                password: {
                    $gt: ""
                }
            }
        });

    assert.equal(response.status, 400);
});

test("Invalid dotted field names are rejected", async () => {

    const response = await request(app)
        .post("/submit")
        .send({
            "user.role": "Admin"
        });

    assert.equal(response.status, 400);
});

// ==================================================
// CSRF TESTS
// ==================================================

test("Missing CSRF token is rejected", async () => {

    const response = await request(app)
        .post("/submit")
        .send({
            content: "Hello"
        });

    assert.equal(response.status, 403);
});

test("Invalid CSRF token is rejected", async () => {

    const response = await request(app)
        .post("/submit")
        .send({
            _csrf: "invalid"
        });

    assert.equal(response.status, 403);
});

test("Valid CSRF token is accepted", async () => {

    const agent = request.agent(app);

    const tokenResponse = await agent.get("/token");

    const response = await agent
        .post("/submit")
        .send({
            _csrf: tokenResponse.body.csrfToken,
            content: "Valid request"
        });

    assert.equal(response.status, 200);
});

test("Token from another session is rejected", async () => {

    const firstAgent = request.agent(app);
    const secondAgent = request.agent(app);

    const tokenResponse = await firstAgent.get("/token");

    await secondAgent.get("/token");

    const response = await secondAgent
        .post("/submit")
        .send({
            _csrf: tokenResponse.body.csrfToken
        });

    assert.equal(response.status, 403);
});

test("Legitimate text containing dollar signs is accepted", async () => {

    const agent = request.agent(app);

    const tokenResponse = await agent.get("/token");

    const response = await agent
        .post("/submit")
        .send({
            _csrf: tokenResponse.body.csrfToken,
            content: "My lunch costs $5.00."
        });

    assert.equal(response.status, 200);
});