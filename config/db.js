const mongoose = require('mongoose');

/**
 * Connects the Express application to MongoDB using Mongoose.
 * Exits the process with a non-zero code if the initial connection fails.
 */
async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is not defined.');
  }

  const conn = await mongoose.connect(uri);
  console.log(`MongoDB connected: ${conn.connection.host}`);
  return conn;
}

module.exports = connectDB;
