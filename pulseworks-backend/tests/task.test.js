const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../app");
const Task = require("../models/Task");
const Activity = require("../models/Activity");
const {
  connectTestDB,
  clearTestDB,
  disconnectTestDB,
} = require("./helpers/testDb");

describe("Task CRUD Routes (/api/tasks)", () => {
  const testUser = {
    name: "Task Tester",
    email: "tester@example.com",
    password: "Password123!",
  };

  let authAgent;

  beforeAll(async () => {
    await connectTestDB();
  });

  beforeEach(async () => {
    authAgent = request.agent(app);
    await authAgent.post("/api/auth/register").send(testUser);
    const loginRes = await authAgent.post("/api/auth/login").send({
      email: testUser.email,
      password: testUser.password,
    });
    expect(loginRes.status).toBe(200);
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  describe("CREATE - POST /api/tasks", () => {
    test("creates a task with valid data and stores it in MongoDB", async () => {
      const payload = {
        title: "Prepare sprint demo",
        description: "Collect screenshots and finalize demo slides.",
        status: "In Progress",
        priority: "High",
        dueDate: "2026-12-31",
      };

      const res = await authAgent.post("/api/tasks").send(payload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        title: payload.title,
        description: payload.description,
        status: payload.status,
        priority: payload.priority,
      });

      const savedTask = await Task.findById(res.body.data._id);
      expect(savedTask).not.toBeNull();
      expect(savedTask.title).toBe(payload.title);

      const activity = await Activity.findOne({ taskTitle: payload.title });
      expect(activity).not.toBeNull();
      expect(activity.action).toBe("Task Created");
    });

    test("returns 400 validation failure when required fields are missing or invalid", async () => {
      const res = await authAgent.post("/api/tasks").send({
        description: "Missing title",
        priority: "High",
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe("Validation failed.");
      expect(await Task.countDocuments()).toBe(0);
    });
  });

  describe("READ - GET /api/tasks and GET /api/tasks/:id", () => {
    test("gets all tasks", async () => {
      await Task.create([
        { title: "First task", status: "Todo", priority: "Low" },
        { title: "Second task", status: "Review", priority: "Urgent" },
      ]);

      const res = await authAgent.get("/api/tasks");

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.count).toBe(2);
      expect(res.body.data).toHaveLength(2);
    });

    test("gets a task by a valid ID", async () => {
      const task = await Task.create({
        title: "Inspect audit report",
        description: "Review dependency advisories.",
        status: "Todo",
        priority: "Medium",
      });

      const res = await authAgent.get(`/api/tasks/${task._id}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data._id).toBe(task._id.toString());
      expect(res.body.data.title).toBe("Inspect audit report");
    });

    test("returns 400 validation error for an invalid task ID", async () => {
      const res = await authAgent.get("/api/tasks/not-a-valid-id");

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe("Validation failed.");
    });

    test("returns 404 when getting a task that does not exist", async () => {
      const nonExistentId = new mongoose.Types.ObjectId().toString();

      const res = await authAgent.get(`/api/tasks/${nonExistentId}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe("Task not found.");
    });
  });

  describe("UPDATE - PUT /api/tasks/:id", () => {
    test("updates an existing task and persists changes in MongoDB", async () => {
      const task = await Task.create({
        title: "Initial task title",
        status: "Todo",
        priority: "Low",
      });

      const res = await authAgent.put(`/api/tasks/${task._id}`).send({
        title: "Updated task title",
        status: "Completed",
        priority: "Urgent",
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        title: "Updated task title",
        status: "Completed",
        priority: "Urgent",
      });

      const updatedTask = await Task.findById(task._id);
      expect(updatedTask.title).toBe("Updated task title");
      expect(updatedTask.status).toBe("Completed");
      expect(updatedTask.priority).toBe("Urgent");
    });

    test("returns 400 validation failure when updating with invalid data", async () => {
      const task = await Task.create({
        title: "Valid task",
        status: "Todo",
        priority: "Medium",
      });

      const res = await authAgent.put(`/api/tasks/${task._id}`).send({
        title: "No",
        status: "UnknownStatus",
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);

      const unchangedTask = await Task.findById(task._id);
      expect(unchangedTask.title).toBe("Valid task");
      expect(unchangedTask.status).toBe("Todo");
    });
  });

  describe("DELETE - DELETE /api/tasks/:id", () => {
    test("deletes an existing task and removes it from MongoDB", async () => {
      const task = await Task.create({
        title: "Task to delete",
        status: "Todo",
        priority: "Low",
      });

      const res = await authAgent.delete(`/api/tasks/${task._id}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe("Task deleted successfully.");

      const deletedTask = await Task.findById(task._id);
      expect(deletedTask).toBeNull();
    });

    test("returns 404 when deleting a task that does not exist", async () => {
      const nonExistentId = new mongoose.Types.ObjectId().toString();

      const res = await authAgent.delete(`/api/tasks/${nonExistentId}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe("Task not found.");
    });
  });

  describe("AUTHENTICATION - Protected CRUD Routes", () => {
    test("rejects unauthenticated requests to POST, PUT, and DELETE /api/tasks", async () => {
      const task = await Task.create({
        title: "Protected task",
        status: "Todo",
        priority: "Medium",
      });

      const createRes = await request(app)
        .post("/api/tasks")
        .send({ title: "Unauthorized task" });
      expect(createRes.status).toBe(401);

      const updateRes = await request(app)
        .put(`/api/tasks/${task._id}`)
        .send({ title: "Unauthorized edit" });
      expect(updateRes.status).toBe(401);

      const deleteRes = await request(app).delete(`/api/tasks/${task._id}`);
      expect(deleteRes.status).toBe(401);

      const stillExists = await Task.findById(task._id);
      expect(stillExists).not.toBeNull();
    });
  });
});

