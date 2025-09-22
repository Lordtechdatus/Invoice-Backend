// File: src/middleware/quota.js
import { query } from "../config/db.js";

const DEFAULT_LIMITS = {
  free: { invoices: 5, salarySlips: 5 },
  pro:  { invoices: Infinity, salarySlips: Infinity }, // paid plan = no cap (edit as needed)
};

function getLimitsForPlan(plan) {
  const limits = DEFAULT_LIMITS[plan] ?? DEFAULT_LIMITS.free;
  return {
    invoices: Number.isFinite(limits.invoices) ? limits.invoices : Infinity,
    salarySlips: Number.isFinite(limits.salarySlips) ? limits.salarySlips : Infinity,
  };
}

// Count rows created this month
async function countThisMonth(userId, table) {
  const sql = `
    SELECT COUNT(*)::int AS c
    FROM ${table}
    WHERE user_id = $1
      AND created_at >= date_trunc('month', now())
      AND created_at <  (date_trunc('month', now()) + interval '1 month')
  `;
  const r = await query(sql, [userId]);
  return r.rows[0].c;
}

/**
 * Middleware factory: enforce monthly quota per resource type.
 * type: 'invoices' | 'salarySlips'
 */
export function enforceMonthlyQuota(type) {
  const table = type === "invoices" ? "invoices" : "salary_slips";

  return async function (req, res, next) {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });

      const userRes = await query(`SELECT plan, plan_expires_at FROM users WHERE id = $1`, [userId]);
      const user = userRes.rows[0] || { plan: "free" };

      // If you want to auto-downgrade when plan expired:
      const planActive = user.plan_expires_at ? new Date(user.plan_expires_at) > new Date() : true;
      const effectivePlan = planActive ? (user.plan || "free") : "free";

      const limits = getLimitsForPlan(effectivePlan);
      const limit = type === "invoices" ? limits.invoices : limits.salarySlips;

      // No limit ⇒ allow
      if (!Number.isFinite(limit)) return next();

      const used = await countThisMonth(userId, table);
      if (used >= limit) {
        // 402 Payment Required is semantically nice; 403 is also fine.
        return res.status(402).json({
          error: "Monthly limit reached",
          code: "LIMIT_REACHED",
          details: {
            resource: type,
            limit,
            used,
            resetsOn: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString().slice(0, 10),
          },
        });
      }

      // Allowed
      next();
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to check quota" });
    }
  };
}
