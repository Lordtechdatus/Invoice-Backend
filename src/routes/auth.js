import express from "express";
import passport from "passport";
import env from "../config/env.js";
import { signup, login, logout } from "../controllers/authController.js";
import { generateToken } from "../utils/jwt.js";


const router = express.Router();


// Local auth
router.get("/signup", signup);
router.post("/login", login);
router.post("/logout", logout);


// Google OAuth
router.get("/google", passport.authenticate("google", { scope: ["email", "profile"] }));


router.get(
"/google/callback",
passport.authenticate("google", { session: false, failureRedirect: "/auth/google/failure" }),
(req, res) => {
const token = generateToken(req.user);
const redirectUrl = `${env.FRONTEND_URL}/auth-success?token=${token}`;
res.redirect(redirectUrl);
}
);


router.get("/google/failure", (_req, res) => {
res.status(401).send("Google authentication failed");
});


export default router;