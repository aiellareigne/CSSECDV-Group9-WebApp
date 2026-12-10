require("dotenv").config();

const app = require("./app");

const {
    connectDB,
    disconnectDB
} = require("./config/database");

const {
    initializeCommunities
} = require("./services/communityService");

// ==================================================
// SERVER CONFIGURATION
// ==================================================

const PORT = Number(process.env.PORT || 3000);

// ==================================================
// SERVER STARTUP
// ==================================================

async function start() {
    try {

        await connectDB();

        await initializeCommunities();

        const server = app.listen(
            PORT,
            "127.0.0.1",
            () => {
                console.log(`Listening to port ${PORT}`);
            }
        );

        server.on("error", async (error) => {
            console.error(
                "Server startup failed:",
                error.code || error.name
            );

            process.exitCode = 1;

            await disconnectDB();
        });

    } catch (error) {

        console.error("Startup failed:", error.name);

        process.exitCode = 1;

        await disconnectDB();
    }
}

start();