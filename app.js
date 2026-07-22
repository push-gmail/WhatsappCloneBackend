const path = require("path");
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth/authRoutes");
const userRoutes = require("./routes/user/userRoutes");
const requireValidSession = require("./middlewares/requireValidSession");

const app = express();

app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://192.168.29.21:5173",
      "http://192.168.1.12:5173",
      "https://whatsapp-clone-frontend-3ucy.vercel.app",
    ],
    credentials: true,
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(
  "/uploads",
  express.static(
    path.join(process.cwd(), "uploads")
  )
);

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "whatsapp-clone-backend",
  });
});

app.use("/api/auth", authRoutes);

app.use(
  "/api/user",
  requireValidSession,
  userRoutes
);

app.use((_req, res) => {
  res.status(404).json({
    message: "Route not found",
  });
});

app.use((error, _req, res, _next) => {
  console.error(error);

  if (error.code === 11000) {
    return res.status(409).json({
      message: "Duplicate value already exists",
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      message: "Validation failed",
      errors: Object.values(
        error.errors
      ).map((item) => item.message),
    });
  }

  res.status(error.status || 500).json({
    message:
      error.message ||
      "Internal server error",
  });
});

module.exports = app;