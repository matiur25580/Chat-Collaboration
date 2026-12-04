const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { authenticate } = require("./authenticate");

const secret = "test-only-secret-that-is-at-least-32-characters-long";
process.env.JWT_SECRET = secret;

function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}

test("authentication forwards database failures instead of reporting invalid credentials", async () => {
  const original = User.findById;
  const databaseError = new Error("MongoDB unavailable");
  try {
    User.findById = () => ({ select: () => Promise.reject(databaseError) });
    const token = jwt.sign({}, secret, { subject: "user-123", algorithm: "HS256" });
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = response();
    let forwarded;
    await authenticate(req, res, error => { forwarded = error; });
    assert.equal(forwarded, databaseError);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body, null);
  } finally {
    User.findById = original;
  }
});

test("authentication keeps invalid tokens as 401 responses", async () => {
  const req = { headers: { authorization: "Bearer invalid-token" } };
  const res = response();
  let forwarded;
  await authenticate(req, res, error => { forwarded = error; });
  assert.equal(res.statusCode, 401);
  assert.equal(forwarded, undefined);
});
