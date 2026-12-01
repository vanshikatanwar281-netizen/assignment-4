require("dotenv").config();

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const EventEmitter = require("events");
const jwt = require("jsonwebtoken");

const connectDB = require("./data/db");
const authRoutes = require("./routes/auth");
const noteRoutes = require("./routes/notes");
const { auth, adminOnly } = require("./middleware/auth");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: "http://localhost:3000"
    }
});

const events = require("./data/events");

app.use(express.json());
app.use(express.static("public"));

// Database connection
connectDB();

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/notes", noteRoutes);

// Protected route
app.get("/api/profile", auth, (req, res) => {
    res.json({
        message: "Protected Profile Access Granted",
        user: req.user
    });
});

// Admin-only route
app.get("/api/admin", auth, adminOnly, (req, res) => {
    res.json({
        message: "Welcome Admin!"
    });
});

// EventEmitter
events.on("userLogin", (email) => {
    console.log("Login Event Triggered:", email);
});

// Socket.IO authentication
io.use((socket, next) => {
    const token = socket.handshake.auth.token;

    if (!token) {
        return next(new Error("Authentication required"));
    }

    try {
        socket.user = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch (error) {
        next(new Error("Invalid Token"));
    }
});

// Real-time chat
io.on("connection", (socket) => {
    console.log("User Connected:", socket.user.email);

    socket.on("chatMessage", (message) => {
        if (typeof message !== "string" ||
            !message.trim() ||
            message.length > 1000) {
            return;
        }

        const chatData = {
            username: socket.user.email,
            message: message.trim(),
            time: new Date()
        };

        console.log("New Message:", chatData);

        io.emit("receiveMessage", chatData);
    });

    socket.on("disconnect", () => {
        console.log("User Disconnected:", socket.user.email);
    });
});

// Server
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});