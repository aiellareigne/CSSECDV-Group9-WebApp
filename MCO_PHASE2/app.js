require("dotenv").config();
if (!process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.length < 32) {
    throw new Error("SESSION_SECRET is missing or too short.");
}

if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not configured.");
}

const express = require("express");
const session = require("express-session");
const cookieParser = require("cookie-parser");
const { engine } = require("express-handlebars");
const mongoose = require("mongoose");
const fileUpload = require("express-fileupload");
const path = require("node:path");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const postRoutes = require("./routes/postRoutes");
const commentRoutes = require("./routes/commentRoutes");
const communityRoutes = require("./routes/communityRoutes");
const {
    initializeCommunities
} = require("./services/communityService");

const app = express();

// ==================================================
// APPLICATION CONFIGURATION
// ==================================================

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

app.use(
    fileUpload({
        limits: {
            fileSize: 5 * 1024 * 1024,
            files: 1
        },
        abortOnLimit: true
    })
);

// ==================================================
// SESSION CONFIGURATION
// ==================================================

// Temporary session configuration.
// This will be replaced during authentication hardening.

app.use(
    session({
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false
    })
);

app.use(cookieParser());

app.use("/", authRoutes);
app.use("/", userRoutes);
app.use("/", postRoutes);
app.use("/", commentRoutes);
app.use("/", communityRoutes);

// ==================================================
// HANDLEBARS CONFIGURATION
// ==================================================

app.engine(
    "hbs",
    engine({
        extname: ".hbs",

        defaultLayout: false,

        partialsDir: path.join(
            __dirname,
            "views",
            "partials"
        ),

        helpers: {
            formatDate: function (date) {
                if (!date) {
                    return "N/A";
                }

                return new Date(date)
                    .toISOString()
                    .split("T")[0];
            }
        }
    })
);

app.set("view engine", "hbs");

app.set(
    "views",
    path.join(__dirname, "views")
);

// ==================================================
// DATABASE CONNECTION AND SERVER STARTUP
// ==================================================

const PORT = Number(process.env.PORT || 3000);

async function start() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);

        console.log("Connected to MongoDB.");

        await initializeCommunities();

        app.listen(PORT, "127.0.0.1", () => {
            console.log(`Listening to port ${PORT}`);
        });

    } catch (error) {
        console.error("Startup failed:", error.name);

        process.exitCode = 1;

        await mongoose.disconnect();
    }
}

start();