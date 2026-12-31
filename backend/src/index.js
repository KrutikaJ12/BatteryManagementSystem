require("dotenv").config();

const express = require("express");
const cors = require("cors");

const { connectDB } = require("./config/database");

const authRoutes = require("./routes/authRoutes");
const batteryRoutes = require("./routes/batteryOperations.routes");

const authenticateToken = require("./middleware/authenticateToken");

const app = express();

app.use(cors());
app.use(express.json());

// Public authentication routes
app.use("/api/auth", authRoutes);

// Protected Battery Operations routes
app.use(
    "/api/battery-operations",
    authenticateToken,
    batteryRoutes
);

// Global error handler
// Global error handler
app.use((err, _req, res, _next) => {
    console.error("API Error:", err.message);

    const sqlNumber =
        err?.number ?? err?.originalError?.info?.number;

    let status = err.statusCode || 500;

    // Swap-related conflicts and battery safety validations
    const conflictErrors = [
        51100, 51101, 51102, 51103, 51104, 51105, 51106,
        51107, 51108, 51109, 51110, 51111
    ];

    // Invalid request parameters
    const badRequestErrors = [
        51120, 51122
    ];

    // Battery not found or inaccessible
    const notFoundErrors = [
        51121
    ];

    if (conflictErrors.includes(sqlNumber)) {
        status = 409;
    } else if (badRequestErrors.includes(sqlNumber)) {
        status = 400;
    } else if (notFoundErrors.includes(sqlNumber)) {
        status = 404;
    }

    res.status(status).json({
        success: false,
        message: err.message || "Unexpected server error.",
        code: sqlNumber || undefined,
    });
});

// Start server after database connection
const port = Number(process.env.PORT || 3001);

async function startServer() {
    try {
        await connectDB();

        app.listen(port, () => {
            console.log(
                `Battery Operations API listening on port ${port}`
            );
        });
    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
}

startServer();