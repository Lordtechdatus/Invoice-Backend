import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import passport from "passport";
import env from "./config/env.js";
import { configureGoogleStrategy } from "./config/passport.js";
import authRoutes from "./routes/auth.js";
import protectedRoutes from "./routes/protected.js";
import healthRoutes from "./routes/health.js";
import invoiceRoutes from "./routes/invoices.js";
import invoiceListRoutes from "./routes/invoice.list.js";
import salaryRoutes from "./routes/salaryslips.js"
import salarySlipsListRoutes from "./routes/salaryslips.list.js";
import invoiceCreateRoutes from "./routes/invoices.create.js";
import salarySlipCreateRoutes from "./routes/salarySlips.create.js";

const app = express();


// CORS
const origins = env.CORS_ORIGINS.split(",").map((o) => o.trim());
app.use(
cors({
origin: function (origin, callback) {
// Allow requests with no origin (mobile apps, curl) or whitelisted origins
if (!origin || origins.includes(origin)) return callback(null, true);
callback(new Error("Not allowed by CORS"));
},
credentials: true,
})
);


// Parsers
app.use(bodyParser.json());


// Passport
configureGoogleStrategy(passport);
app.use(passport.initialize());


// Routes
app.use("/auth", authRoutes); // /auth/signup, /auth/login, /auth/google, ...
app.use("/api", protectedRoutes); // /api/protected
app.use("/api", healthRoutes); // /api/ping and root
app.use("/api/invoices", invoiceCreateRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/invoices", invoiceListRoutes);
app.use("/api/salary-slips", salarySlipCreateRoutes);
app.use("/api/salary-slips", salaryRoutes);
app.use("/api/salary-slips", salarySlipsListRoutes);


export default app;