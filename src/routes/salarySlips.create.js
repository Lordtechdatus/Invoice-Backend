// File: src/routes/salarySlips.create.js
import express from "express";
import { verifyToken } from "../middleware/auth.js";
import { enforceMonthlyQuota } from "../middleware/quota.js";
import { query, getClient } from "../config/db.js";

const router = express.Router();

/**
 * POST /api/salary-slips
 * Body expects:
 * {
 *   slipNo: "PAY00001", issueDate: "2025-01-12", payPeriod: "Jan 2025",
 *   employee: { Name, EmpId, ... },
 *   earnings:   [{ type, amount }],
 *   deductions: [{ type, amount }],
 *   grossEarnings, totalDeductions,
 *   notes, logoImage, signatureRole, signatureImage, status
 * }
 *
 * - Enforces monthly quota (free = 5 per month)
 * - Inserts/Upserts slip + replaces earnings/deductions in a transaction
 * - net_salary is computed by DB as (gross_earnings - total_deductions)
 */
router.post("/", verifyToken, enforceMonthlyQuota("salarySlips"), async (req, res) => {
  const userId = req.user.id;

  const {
    slipNo,
    issueDate,
    payPeriod = null,
    employee = {},
    earnings = [],
    deductions = [],
    grossEarnings = 0,
    totalDeductions = 0,
    notes = null,
    logoImage = null,
    signatureRole = null,
    signatureImage = null,
    status = "pending",
  } = req.body || {};

  const client = await getClient();
  try {
    await client.query("BEGIN");

    // 1) Upsert slip header (unique on user_id + slip_no recommended)
    const slip = await client.query(
      `INSERT INTO salary_slips
         (user_id, slip_no, issue_date, pay_period, employee,
          gross_earnings, total_deductions,
          notes, logo_image, signature_role, signature_image, status)
       VALUES
         ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (user_id, slip_no) DO UPDATE SET
         issue_date       = EXCLUDED.issue_date,
         pay_period       = EXCLUDED.pay_period,
         employee         = EXCLUDED.employee,
         gross_earnings   = EXCLUDED.gross_earnings,
         total_deductions = EXCLUDED.total_deductions,
         notes            = EXCLUDED.notes,
         logo_image       = EXCLUDED.logo_image,
         signature_role   = EXCLUDED.signature_role,
         signature_image  = EXCLUDED.signature_image,
         status           = EXCLUDED.status
       RETURNING id, slip_no, issue_date, pay_period, net_salary, status, created_at`,
      [
        userId, slipNo, issueDate, payPeriod, employee,
        Number(grossEarnings), Number(totalDeductions),
        notes, logoImage, signatureRole, signatureImage, status
      ]
    );

    const slipId = slip.rows[0].id;

    // 2) Replace earnings/deductions
    await client.query(`DELETE FROM salary_earnings   WHERE slip_id = $1`, [slipId]);
    await client.query(`DELETE FROM salary_deductions WHERE slip_id = $1`, [slipId]);

    if (Array.isArray(earnings) && earnings.length > 0) {
      const eVals = [];
      const ePlaceholders = earnings.map((e, i) => {
        const base = i * 3;
        eVals.push(slipId, e.type || "", Number(e.amount || 0));
        return `($${base + 1}, $${base + 2}, $${base + 3})`;
      }).join(", ");
      await client.query(
        `INSERT INTO salary_earnings (slip_id, type, amount)
         VALUES ${ePlaceholders}`,
        eVals
      );
    }

    if (Array.isArray(deductions) && deductions.length > 0) {
      const dVals = [];
      const dPlaceholders = deductions.map((d, i) => {
        const base = i * 3;
        dVals.push(slipId, d.type || "", Number(d.amount || 0));
        return `($${base + 1}, $${base + 2}, $${base + 3})`;
      }).join(", ");
      await client.query(
        `INSERT INTO salary_deductions (slip_id, type, amount)
         VALUES ${dPlaceholders}`,
        dVals
      );
    }

    await client.query("COMMIT");
    res.json({ slip: slip.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ error: "Failed to create salary slip" });
  } finally {
    client.release();
  }
});

export default router;
