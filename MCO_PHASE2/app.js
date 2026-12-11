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
const helmet = require("helmet");

// ==================================================
// CONFIGURATION IMPORTS
// ==================================================

const configureSession = require("./config/session");

// ==================================================
// MIDDLEWARE IMPORTS
// ==================================================

const {validateInput} = require("./middleware/noSqlProtection");
const {csrfProtection} = require("./middleware/csrfProtection");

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
const moderatorRoutes = require("./routes/moderatorRoutes");

// ==================================================
// INITIALIZE EXPRESS
// ==================================================

const app = express();

// ==================================================
// SECURITY HEADERS
// ==================================================

app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            scriptSrc: ["'self'", "'unsafe-inline'"],
            scriptSrcAttr: ["'unsafe-inline'"],
            upgradeInsecureRequests: null
        }
    },
    strictTransportSecurity: false
}));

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
// INPUT VALIDATION
// ==================================================

app.use(validateInput);

// ==================================================
// SESSION CONFIGURATION
// ==================================================

app.use(configureSession());

app.use(cookieParser());

//CSRF Protection
app.use(csrfProtection);

// Expose logged-in session user to all Handlebars templates
app.use((req, res, next) => {
    res.locals.currentUser = req.session?.user || null;
    next();
});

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
            },

            eq: function (a, b) {
                return a === b;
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
app.use("/", moderatorRoutes);

// ==================================================
// 404 & GLOBAL SAFE ERROR HANDLERS (NO STACK TRACES)
// ==================================================

app.use((req, res) => {
    return res.status(404).render("error", {
        statusCode: 404,
        title: "Page Not Found",
        message: "The page you requested could not be found."
    });
});

app.use((err, req, res, next) => {
    console.error("Unhandled application error:", err?.name || "Error");

    if (res.headersSent) {
        return next(err);
    }

    const status = err?.status === 403 ? 403 : 500;
    const title = status === 403 ? "Forbidden" : "Server Error";
    const message = status === 403
        ? "Invalid or missing security token. Please refresh the page and try again."
        : "An unexpected error occurred while processing your request.";

    return res.status(status).render("error", {
        statusCode: status,
        title,
        message
    });
});

// ==================================================
// EXPORT APPLICATION
// ==================================================

module.exports = app;