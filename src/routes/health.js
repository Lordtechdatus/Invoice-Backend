import express from "express";
const router = express.Router();


router.get("/ping", (_req, res) => {
res.json({ message: "pong from server" });
});


router.get("/", (_req, res) => {
res.send("Invoice App API is running");
});


export default router;