require("dotenv").config();

const http = require("http");
const { Server } = require("socket.io");

const app = require("./app");
const connectDB = require("./config/db");

const registerChatSocket = require(
  "./sockets/chatSocket"
);

const {
  startStatusExpiryCron,
} = require(
  "./cron/statusExpiryCron"
);

const resetOnlinePresence = require(
  "./utils/resetOnlinePresence"
);

const PORT = Number(
  process.env.PORT || 5000
);

const httpServer =
  http.createServer(app);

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

console.log(
  "Allowed frontend origins:",
  allowedOrigins
);

const io = new Server(
  httpServer,
  {
    cors: {
      origin(origin, callback) {
        if (!origin) {
          return callback(null, true);
        }

        if (
          allowedOrigins.includes(origin)
        ) {
          return callback(null, true);
        }

        console.error(
          `Socket.IO CORS blocked origin: ${origin}`
        );

        return callback(
          new Error(
            "Origin is not allowed by Socket.IO CORS"
          )
        );
      },

      methods: [
        "GET",
        "POST",
      ],

      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "x-user-id",
        "x-session-id",
      ],

      credentials: true,
    },

    transports: [
      "websocket",
      "polling",
    ],

    pingTimeout: 20000,
    pingInterval: 25000,
  }
);

registerChatSocket(io);

const startServer = async () => {
  try {
    await connectDB();

    await resetOnlinePresence();

    startStatusExpiryCron();

    httpServer.listen(
      PORT,
      "0.0.0.0",
      () => {
        console.log(
          `Backend running on port ${PORT}`
        );

        console.log(
          `Backend health URL: https://server.aggr.co.in/api/health`
        );
      }
    );
  } catch (error) {
    console.error(
      "Server startup failed:",
      error
    );

    process.exit(1);
  }
};

startServer();