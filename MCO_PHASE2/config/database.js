const mongoose = require("mongoose");

// ==================================================
// CONNECT TO DATABASE
// ==================================================

const connectDB = async () => {

    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI is not configured.");
    }

    await mongoose.connect(process.env.MONGODB_URI);

    console.log("Connected to MongoDB.");
};

// ==================================================
// DISCONNECT FROM DATABASE
// ==================================================

const disconnectDB = async () => {

    await mongoose.disconnect();

    console.log("Disconnected from MongoDB.");
};

// ==================================================
// EXPORT DATABASE FUNCTIONS
// ==================================================

module.exports = {
    connectDB,
    disconnectDB
};