const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const test = require("node:test");
const app = require("../server");
const Task = require("../models/Task");
const User = require("../models/User");

test("requires authentication, validates tasks, and rate-limits by user", async () => {
  const originalSecret = process.env.JWT_SECRET;
  const originalFindUser = User.findById;
  const originalFindTask = Task.findById;
  const secret = "test-jwt-secret";
  const userIds = [
    "111111111111111111111111",
    "222222222222222222222222",
  ];
  process.env.JWT_SECRET = secret;
  User.findById = (id) => ({
    select: async () => ({ _id: id }),
  });
  Task.findById = async () => null;

  const server = app.listen(0);
  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const url = `http://127.0.0.1:${server.address().port}/api/tasks`;
    const postSummary = (id, userId) => {
      const headers = {};
      if (userId) {
        headers.Cookie = `pulseworks_token=${jwt.sign({ userId }, secret)}`;
      }
      return fetch(`${url}/${id}/summarize`, { method: "POST", headers });
    };

    assert.equal((await postSummary("invalid-id")).status, 401);
    assert.equal((await postSummary("invalid-id", userIds[0])).status, 400);
    assert.equal((await postSummary("111111111111111111111111", userIds[0])).status, 404);
    assert.equal((await postSummary("invalid-id", userIds[1])).status, 400);
    assert.equal((await postSummary("invalid-id", userIds[0])).status, 400);
    assert.equal((await postSummary("invalid-id", userIds[0])).status, 400);
    assert.equal((await postSummary("invalid-id", userIds[0])).status, 400);

    const limitedResponse = await postSummary("invalid-id", userIds[0]);
    assert.equal(limitedResponse.status, 429);
    assert.equal(
      (await limitedResponse.json()).message,
      "Too many summary requests. Please try again later."
    );
  } finally {
    const closed = new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    server.closeAllConnections();
    await closed;
    User.findById = originalFindUser;
    Task.findById = originalFindTask;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});
