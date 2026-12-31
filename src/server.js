require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");

const { getPool } = require("./config/db");
const errorHandler = require("./middleware/errorHandler.js");

const authRoutes = require("./routes/authroutes.js");
const lookupRoutes = require("./routes/lookuproutes.js");
const studentRoutes = require("./routes/student.routes.js");
const paymentController = require("./controllers/payment.controller.js");

const app = express();

/*
  Security middleware
*/
app.use(helmet());

/*
  CORS
*/
app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true
  })
);

/*
  Razorpay webhook
  Webhook route ko express.json() se pehle rakhna zaroori hai.
*/
app.post(
  "/api/payments/razorpay/webhook",
  express.raw({
    type: "application/json",
    limit: "1mb"
  }),
  paymentController.webhook
);

/*
  General middleware
*/
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

/*
  Health check
*/
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "API is running"
  });
});

/*
  API routes
*/
app.use("/api/auth", authRoutes);
app.use("/api/lookup", lookupRoutes);
app.use("/api/student", studentRoutes);

/*
  404 handler
*/
app.use((req, res) => {
  res.status(404).json({
    message: "Not found",
    path: req.originalUrl
  });
});

/*
  Error handler
*/
app.use(errorHandler);

/*
  Hostinger PORT ko use karo.
  3306 database ka port hai, app ka port nahi.
*/
const port = Number(process.env.PORT) || 3000;
const host = "0.0.0.0";

/*
  Database connect karke app start karo
*/
getPool()
  .then(() => {
    app.listen(port, host, () => {
      console.log(`API running on port ${port}`);
    });
  })
  .catch((error) => {
    console.error("Database connection failed:", error.message);
    process.exit(1);
  });