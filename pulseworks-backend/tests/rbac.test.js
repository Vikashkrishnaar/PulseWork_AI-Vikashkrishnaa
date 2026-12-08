const request = require("supertest");
const app = require("../app");
const User = require("../models/User");
const {
  connectTestDB,
  clearTestDB,
  disconnectTestDB,
} = require("./helpers/testDb");

describe("Role-Based Access Control (RBAC) - /api/admin/dashboard", () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  test("returns 401 Unauthorized when an unauthenticated user accesses the admin route", async () => {
    const res = await request(app).get("/api/admin/dashboard");

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test("returns 403 Forbidden when an authenticated Member accesses the admin route", async () => {
    const memberCredentials = {
      name: "Regular Member",
      email: "member@example.com",
      password: "Password123!",
    };

    const agent = request.agent(app);
    await agent.post("/api/auth/register").send(memberCredentials);
    await agent.post("/api/auth/login").send({
      email: memberCredentials.email,
      password: memberCredentials.password,
    });

    const res = await agent.get("/api/admin/dashboard");

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("Forbidden.");
  });

  test("returns 200 OK when an authenticated Admin accesses the admin route", async () => {
    const adminCredentials = {
      name: "Admin User",
      email: "admin@example.com",
      password: "AdminPassword123!",
      role: "Admin",
    };

    await User.create(adminCredentials);

    const agent = request.agent(app);
    const loginRes = await agent.post("/api/auth/login").send({
      email: adminCredentials.email,
      password: adminCredentials.password,
    });
    expect(loginRes.status).toBe(200);

    const res = await agent.get("/api/admin/dashboard");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      name: adminCredentials.name,
      email: adminCredentials.email,
      role: "Admin",
    });
  });
});

