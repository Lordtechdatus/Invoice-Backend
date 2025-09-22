// File: src/routes/usage.js
import express from "express";
import { query } from "../config/db.js";
import { verifyToken } from "../middleware/auth.js";

const router = express.Router();

router.get("/", verifyToken, async (req, res) => {
  const userId = req.user.id;
  const [inv, slip, user] = await Promise.all([
    query(`SELECT COUNT(*)::int AS c FROM invoices WHERE user_id=$1
           AND created_at >= date_trunc('month', now()) AND created_at < date_trunc('month', now()) + interval '1 month'`, [userId]),
    query(`SELECT COUNT(*)::int AS c FROM salary_slips WHERE user_id=$1
           AND created_at >= date_trunc('month', now()) AND created_at < date_trunc('month', now()) + interval '1 month'`, [userId]),
    query(`SELECT plan, plan_expires_at FROM users WHERE id=$1`, [userId]),
  ]);

  res.json({
    plan: user.rows[0]?.plan || "free",
    invoices: { used: inv.rows[0].c, limit: 5 },
    salarySlips: { used: slip.rows[0].c, limit: 5 },
    resetsOn: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1)
      .toISOString().slice(0, 10),
  });
});

export default router;
