const request = require("supertest");
const app = require("../app");
const User = require("../models/User");
const {
  connectTestDB,
  clearTestDB,
  disconnectTestDB,
} = require("./helpers/testDb");

describe("Authentication Routes (/api/auth)", () => {
  const validUser = {
    name: "Alice Johnson",
    email: "alice@example.com",
    password: "Password123!",
  };

  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  describe("POST /api/auth/register", () => {
    test("registers a user with valid name, email, and password and saves them to the test database", async () => {
      const res = await request(app).post("/api/auth/register").send(validUser);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        name: validUser.name,
        email: validUser.email,
        role: "Member",
      });
      expect(res.body.data.password).toBeUndefined();

      const savedUser = await User.findOne({ email: validUser.email });
      expect(savedUser).not.toBeNull();
      expect(savedUser.name).toBe(validUser.name);
      expect(savedUser.role).toBe("Member");
    });

    test("returns 409 when registering with an already existing email", async () => {
      await request(app).post("/api/auth/register").send(validUser);

      const res = await request(app).post("/api/auth/register").send(validUser);

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/already exists/i);
    });

    test("returns 400 validation failure when required fields are missing", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "",
        email: "not-an-email",
        password: "123",
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe("Validation failed.");
      expect(Array.isArray(res.body.errors)).toBe(true);
      expect(res.body.errors.length).toBeGreaterThanOrEqual(3);
    });

    test("stores the password as a bcrypt hash rather than plaintext", async () => {
      await request(app).post("/api/auth/register").send(validUser);

      const savedUser = await User.findOne({ email: validUser.email }).select("+password");
      expect(savedUser).not.toBeNull();
      expect(savedUser.password).toBeDefined();
      expect(savedUser.password).not.toBe(validUser.password);
      expect(savedUser.password).toMatch(/^\$2[aby]\$/);
      expect(await savedUser.comparePassword(validUser.password)).toBe(true);
    });

    test("prevents public registration from assigning the Admin role", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({ ...validUser, role: "Admin" });

      expect(res.status).toBe(201);
      expect(res.body.data.role).toBe("Member");

      const savedUser = await User.findOne({ email: validUser.email });
      expect(savedUser.role).toBe("Member");
    });
  });

  describe("POST /api/auth/login", () => {
    beforeEach(async () => {
      await request(app).post("/api/auth/register").send(validUser);
    });

    test("logs in with correct credentials and sets an HttpOnly authentication cookie without exposing the JWT", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: validUser.email,
        password: validUser.password,
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        name: validUser.name,
        email: validUser.email,
        role: "Member",
      });
      expect(res.body.token).toBeUndefined();
      expect(res.body.data.token).toBeUndefined();

      const setCookie = res.headers["set-cookie"];
      expect(Array.isArray(setCookie)).toBe(true);
      const authCookie = setCookie.find((cookie) => cookie.startsWith("pulseworks_token="));
      expect(authCookie).toBeDefined();
      expect(authCookie).toMatch(/HttpOnly/i);
      expect(authCookie).not.toMatch(/^pulseworks_token=;/);
    });

    test("returns 401 when logging in with an incorrect password", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: validUser.email,
        password: "WrongPassword123!",
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.headers["set-cookie"]).toBeUndefined();
    });

    test("returns 401 when logging in with an unknown email", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: "unknown@example.com",
        password: validUser.password,
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.headers["set-cookie"]).toBeUndefined();
    });
  });

  describe("Protected Routes & Logout (/api/auth/me, /api/auth/logout)", () => {
    beforeEach(async () => {
      await request(app).post("/api/auth/register").send(validUser);
    });

    test("rejects GET /api/auth/me without an authentication cookie", async () => {
      const res = await request(app).get("/api/auth/me");

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test("allows access to GET /api/auth/me after logging in with a cookie-preserving agent", async () => {
      const agent = request.agent(app);

      const loginRes = await agent.post("/api/auth/login").send({
        email: validUser.email,
        password: validUser.password,
      });
      expect(loginRes.status).toBe(200);

      const meRes = await agent.get("/api/auth/me");
      expect(meRes.status).toBe(200);
      expect(meRes.body.success).toBe(true);
      expect(meRes.body.data).toMatchObject({
        name: validUser.name,
        email: validUser.email,
        role: "Member",
      });
    });

    test("clears the authentication cookie on POST /api/auth/logout", async () => {
      const agent = request.agent(app);

      await agent.post("/api/auth/login").send({
        email: validUser.email,
        password: validUser.password,
      });

      const logoutRes = await agent.post("/api/auth/logout");
      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body.success).toBe(true);

      const setCookie = logoutRes.headers["set-cookie"];
      expect(Array.isArray(setCookie)).toBe(true);
      const clearedCookie = setCookie.find((cookie) => cookie.startsWith("pulseworks_token="));
      expect(clearedCookie).toBeDefined();
      expect(clearedCookie).toMatch(/^pulseworks_token=;/);
    });

    test("rejects protected routes after logging out", async () => {
      const agent = request.agent(app);

      await agent.post("/api/auth/login").send({
        email: validUser.email,
        password: validUser.password,
      });
      await agent.post("/api/auth/logout");

      const meRes = await agent.get("/api/auth/me");
      expect(meRes.status).toBe(401);
      expect(meRes.body.success).toBe(false);
    });
  });
});

