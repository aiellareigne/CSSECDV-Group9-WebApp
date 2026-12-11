// ==================================================
// ENVIRONMENT VALIDATION
// ==================================================

if (
    !process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.length < 32
) {
    throw new Error(
        "SESSION_SECRET is missing or too short."
    );
}

if (!process.env.MONGODB_URI) {
    throw new Error(
        "MONGODB_URI is not configured."
    );
}

// ==================================================
// DEPENDENCIES
// ==================================================

const express = require("express");
const cookieParser = require("cookie-parser");
const { engine } = require("express-handlebars");
const fileUpload = require("express-fileupload");
const path = require("node:path");

// ==================================================
// CONFIGURATION IMPORTS
// ==================================================

const configureSession = require("./config/session");

// ==================================================
// ROUTE IMPORTS
// ==================================================

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const postRoutes = require("./routes/postRoutes");
const commentRoutes = require("./routes/commentRoutes");
const communityRoutes = require("./routes/communityRoutes");
const passwordRoutes = require("./routes/passwordRoutes");
const recoveryRoutes = require("./routes/recoveryRoutes");
const adminRoutes = require("./routes/adminRoutes");

// ==================================================
// INITIALIZE EXPRESS
// ==================================================

const app = express();

// ==================================================
// APPLICATION MIDDLEWARE
// ==================================================

app.use(express.json());

app.use(express.urlencoded({
    extended: true
}));

app.use(express.static(
    path.join(__dirname, "public")
));

// Temporary file upload configuration.
// Secure file validation will be implemented later.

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

app.use(configureSession());

app.use(cookieParser());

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

                const parsedDate = new Date(date);

                if (Number.isNaN(parsedDate.getTime())) {
                    return "N/A";
                }

                return parsedDate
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
// ROUTE CONFIGURATION
// ==================================================

app.use("/", authRoutes);
app.use("/", userRoutes);
app.use("/", postRoutes);
app.use("/", commentRoutes);
app.use("/", communityRoutes);
app.use("/", passwordRoutes);
app.use("/", recoveryRoutes);
app.use("/", adminRoutes);

// ==================================================
// EXPORT APPLICATION
// ==================================================

module.exports = app;