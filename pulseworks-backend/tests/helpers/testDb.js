const os = require("node:os");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

let mongoServer;

/**
 * Starts an isolated in-memory MongoDB instance and connects Mongoose to it.
 */
async function connectTestDB() {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = process.env.JWT_SECRET || "pulseworks-test-jwt-secret";

  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  process.env.MONGO_URI = uri;

  // Provide the Node os module directly so the MongoDB v7 driver does not invoke
  // dynamic import('os') inside Jest's CommonJS VM test environment.
  await mongoose.connect(uri, {
    runtimeAdapters: { os },
  });
}

/**
 * Removes all documents from every collection in the test database.
 */
async function clearTestDB() {
  const { collections } = mongoose.connection;
  await Promise.all(
    Object.values(collections).map((collection) => collection.deleteMany({}))
  );
}

/**
 * Disconnects Mongoose and stops the in-memory MongoDB server.
 */
async function disconnectTestDB() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
}

module.exports = {
  connectTestDB,
  clearTestDB,
  disconnectTestDB,
};

