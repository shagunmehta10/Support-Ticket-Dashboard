import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import mongoose from "mongoose";

import { authRouter } from "./routes/auth.js";
import { apiRouter } from "./routes/api.js";
import { knowledgeRouter } from "./routes/knowledge.js";
import { startGmailAutoSync } from "./services/gmailSyncService.js";


const app = express();

const isProduction = process.env.FRONTEND_URL?.startsWith("https://") ?? false;

if (isProduction) {
  app.set("trust proxy", 1);
}
const port = process.env.PORT || 5000;

const allowedOrigins = [
  process.env.FRONTEND_URL,
  "http://localhost:8501",
  "http://127.0.0.1:8501",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(
          new Error(
            "CORS policy does not allow access from the specified Origin.",
          ),
        );
      }
    },
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());
app.use(morgan("dev"));


app.get("/", (req, res) => {
  res.json({ status: "ok", message: "Support Ticket Dashboard API is running." });
});

app.use("/auth", authRouter);
app.use("/api", apiRouter);
app.use("/api/knowledge", knowledgeRouter);

async function startServer() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI environment variable is missing.");
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected");

    app.listen(port, () => {
      console.log(`Server listening on port ${port}`);
      startGmailAutoSync();
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
