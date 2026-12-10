const mongoose = require("mongoose");
const { resolveMongoUri } = require("./mongoClient");

async function connectDB() {
  const uri = resolveMongoUri();

  try {
    await mongoose.connect(uri);
    console.log(`MongoDB connected: ${mongoose.connection.name}`);
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    throw error;
  }
}

module.exports = connectDB;
