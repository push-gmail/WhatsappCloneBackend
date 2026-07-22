require("dotenv").config();

const http = require("http");

const {
  Server,
} = require("socket.io");

const app = require("./app");

const connectDB = require(
  "./config/db"
);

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

const allowedOrigins = String(
  process.env.FRONTEND_URL ||
    "http://localhost:5173,http://192.168.1.12:5173"
)
  .split(",")
  .map((origin) =>
    origin.trim()
  )
  .filter(Boolean);

const io = new Server(
  httpServer,
  {
    cors: {
      origin: allowedOrigins,

      methods: [
        "GET",
        "POST",
        "PATCH",
        "DELETE",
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
          `Backend running on http://localhost:${PORT}`
        );

        console.log(
          `Backend mobile URL: http://192.168.1.12:${PORT}`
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