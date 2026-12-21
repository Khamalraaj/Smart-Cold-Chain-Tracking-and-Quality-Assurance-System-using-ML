const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let memoryServer;

const connectDB = async () => {
  try {
    if (mongoose.connection.readyState === 1) {
      return mongoose.connection;
    }

    if (!process.env.MONGO_URI) {
      console.warn('⚠️ MONGO_URI missing. Starting an in-memory MongoDB instance for demo mode.');
      memoryServer = await MongoMemoryServer.create();
      process.env.MONGO_URI = memoryServer.getUri();
    }

    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`MongoDB Error: ${error.message}`);
    if (memoryServer) {
      await memoryServer.stop().catch(() => {});
    }
    // Keep the app usable in demo mode even when no persistent database is configured.
  }
};

module.exports = connectDB;
