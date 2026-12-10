const { MongoClient } = require("mongodb");

let client = null;

function resolveMongoUri() {
  if (process.env.MONGODB_URI) {
    return process.env.MONGODB_URI;
  }
  if (process.env.MONGO_URI) {
    return process.env.MONGO_URI;
  }
  if (process.env.MONGODB_USERNAME && process.env.MONGODB_PASSWORD) {
    const username = encodeURIComponent(process.env.MONGODB_USERNAME);
    const password = encodeURIComponent(process.env.MONGODB_PASSWORD);
    return `mongodb+srv://${username}:${password}@pulsework.b1zdwpg.mongodb.net/`;
  }
  throw new Error("MONGODB_URI (or MONGO_URI) is not configured.");
}

function getMongoClient() {
  if (!client) {
    client = new MongoClient(resolveMongoUri());
  }
  return client;
}

async function connectToMongoDB() {
  const mongoClient = getMongoClient();
  try {
    await mongoClient.connect();
    console.log("You successfully connected to MongoDB!");
    return mongoClient;
  } catch (err) {
    console.dir(err);
    throw err;
  }
}

// Call this only when your application terminates
async function disconnectFromMongoDB() {
  if (client) {
    await client.close();
    client = null;
  }
}

module.exports = {
  connectToMongoDB,
  disconnectFromMongoDB,
  getMongoClient,
  resolveMongoUri,
};
