const mongoose = require("mongoose");
const { resolveMongoUri } = require("./mongoClient");

let connectionPromise = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!connectionPromise) {
    const uri = resolveMongoUri();
    connectionPromise = mongoose
      .connect(uri)
      .then(() => {
        console.log(`MongoDB connected: ${mongoose.connection.name}`);
        return mongoose.connection;
      })
      .catch((error) => {
        connectionPromise = null;
        console.error("MongoDB connection failed:", error.message);
        throw error;
      });
  }

  return connectionPromise;
}

module.exports = connectDB;
