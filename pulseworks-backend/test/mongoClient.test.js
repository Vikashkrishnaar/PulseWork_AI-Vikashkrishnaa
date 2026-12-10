const assert = require("node:assert/strict");
const test = require("node:test");
const { MongoMemoryServer } = require("mongodb-memory-server");
const {
  connectToMongoDB,
  disconnectFromMongoDB,
  resolveMongoUri,
} = require("../config/mongoClient");

function saveEnv(keys) {
  const snapshot = {};
  for (const key of keys) {
    snapshot[key] = process.env[key];
  }
  return snapshot;
}

function restoreEnv(snapshot) {
  for (const [key, value] of Object.entries(snapshot)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

test("resolveMongoUri prefers MONGODB_URI, falls back to MONGO_URI, then credentials", () => {
  const snapshot = saveEnv([
    "MONGODB_URI",
    "MONGO_URI",
    "MONGODB_USERNAME",
    "MONGODB_PASSWORD",
  ]);

  try {
    process.env.MONGODB_URI = "mongodb+srv://primary.example.net/";
    process.env.MONGO_URI = "mongodb://127.0.0.1:27017/fallback";
    assert.equal(resolveMongoUri(), "mongodb+srv://primary.example.net/");

    delete process.env.MONGODB_URI;
    assert.equal(resolveMongoUri(), "mongodb://127.0.0.1:27017/fallback");

    delete process.env.MONGO_URI;
    process.env.MONGODB_USERNAME = "user@name";
    process.env.MONGODB_PASSWORD = "p@ss:word";
    assert.equal(
      resolveMongoUri(),
      "mongodb+srv://user%40name:p%40ss%3Aword@pulsework.b1zdwpg.mongodb.net/"
    );

    delete process.env.MONGODB_USERNAME;
    delete process.env.MONGODB_PASSWORD;
    assert.throws(() => resolveMongoUri(), /not configured/);
  } finally {
    restoreEnv(snapshot);
  }
});

test("connectToMongoDB connects, pings, and disconnectFromMongoDB closes the client", async () => {
  const snapshot = saveEnv(["MONGODB_URI", "MONGO_URI"]);
  const mongoServer = await MongoMemoryServer.create();

  try {
    process.env.MONGODB_URI = mongoServer.getUri();
    const client = await connectToMongoDB();
    const pingResult = await client.db("admin").command({ ping: 1 });
    assert.equal(pingResult.ok, 1);

    await disconnectFromMongoDB();
  } finally {
    await disconnectFromMongoDB();
    await mongoServer.stop();
    restoreEnv(snapshot);
  }
});
