const path = require("path");
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth/authRoutes");
const userRoutes = require("./routes/user/userRoutes");
const requireValidSession = require(
  "./middlewares/requireValidSession"
);

const app = express();

const defaultAllowedOrigins = [
  "http://localhost:5173",
  "http://localhost",
  "https://localhost",
  "capacitor://localhost",

  "http://192.168.29.21:5173",
  "http://192.168.1.12:5173",

  "https://whatsapp-clone-frontend-3ucy.vercel.app",
  "https://aggr.co.in",
  "https://www.aggr.co.in",
  "https://whatsapp.aggr.co.in",
];

const environmentOrigins = String(
  process.env.FRONTEND_URL || ""
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedOrigins = [
  ...new Set([
    ...defaultAllowedOrigins,
    ...environmentOrigins,
  ]),
];

const corsOptions = {
  origin(origin, callback) {
    // Postman, curl and server-to-server requests
    // generally do not contain an Origin header.
    if (!origin) {
      return callback(null, true);
    }

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    console.error(
      `Express CORS blocked origin: ${origin}`
    );

    return callback(
      new Error(
        `Origin ${origin} is not allowed by CORS`
      )
    );
  },

  credentials: true,

  methods: [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ],

 allowedHeaders: [
    "Content-Type",
    "Authorization",
    "x-user-id",
    "x-session-id",
  ],
};

app.use(cors(corsOptions));


app.use(
  express.json({
    limit: "2mb",
  })
);

app.use(
  express.urlencoded({
    extended: true,
  })
);

app.use(
  "/uploads",
  express.static(
    path.join(process.cwd(), "uploads")
  )
);

app.get("/api/health", (_req, res) => {
  return res.status(200).json({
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
  return res.status(404).json({
    message: "Route not found",
  });
});

app.use((error, _req, res, _next) => {
  console.error(error);

  if (error.code === 11000) {
    return res.status(409).json({
      message:
        "Duplicate value already exists",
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

  if (
    String(error.message || "").includes(
      "not allowed by CORS"
    )
  ) {
    return res.status(403).json({
      message: error.message,
    });
  }

  return res
    .status(error.status || 500)
    .json({
      message:
        error.message ||
        "Internal server error",
    });
});

module.exports = app;