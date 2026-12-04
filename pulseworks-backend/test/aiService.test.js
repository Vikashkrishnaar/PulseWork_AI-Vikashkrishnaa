const assert = require("node:assert/strict");
const test = require("node:test");
const { summarizeTask } = require("../services/aiService");

test("sends the task to OpenAI and returns only its summary", async () => {
  const originalFetch = global.fetch;
  const originalApiKey = process.env.OPENAI_API_KEY;
  const originalModel = process.env.OPENAI_MODEL;
  process.env.OPENAI_API_KEY = "test-key";
  process.env.OPENAI_MODEL = "test-model";

  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.openai.com/v1/chat/completions");
    assert.equal(options.headers.Authorization, "Bearer test-key");
    const request = JSON.parse(options.body);
    assert.equal(request.model, "test-model");
    assert.match(request.messages[1].content, /Complete the database assignment/);
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "Create collections and perform CRUD operations." } }],
      }),
    };
  };

  try {
    assert.equal(
      await summarizeTask("Database assignment", "Complete the database assignment."),
      "Create collections and perform CRUD operations."
    );
  } finally {
    global.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalApiKey;
    if (originalModel === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = originalModel;
  }
});

test("returns a generic 502 error when the provider fails", async () => {
  const originalFetch = global.fetch;
  const originalApiKey = process.env.OPENAI_API_KEY;
  const originalModel = process.env.OPENAI_MODEL;
  process.env.OPENAI_API_KEY = "test-key";
  process.env.OPENAI_MODEL = "test-model";
  global.fetch = async () => {
    throw new Error("Sensitive provider response");
  };

  try {
    await assert.rejects(summarizeTask("A task", ""), (error) => {
      assert.equal(error.statusCode, 502);
      assert.equal(error.message, "AI summarization is temporarily unavailable.");
      return true;
    });
  } finally {
    global.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalApiKey;
    if (originalModel === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = originalModel;
  }
});
