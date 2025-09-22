import express from "express";
import { query, getClient } from "../config/db.js";

const router = express.Router();

router.post("/", async (req, res) => {
  const {
    slipNo,            // string (PAY00001)
    issueDate,         // yyyy-mm-dd
    payPeriod,         // string
    employee,          // object (from your form)
    earnings,          // [{ type, amount }]
    deductions,        // [{ type, amount }]
    grossEarnings,     // number
    totalDeductions,   // number
    notes,             // string
    logoImage,         // base64 or url
    signatureRole,     // string
    signatureImage,    // base64 or url
    status             // e.g. "pending"
  } = req.body;

  const client = await getClient();
  try {
    await client.query("BEGIN");

    // 1) Upsert slip header
    const upsertSql = `
      INSERT INTO salary_slips (
        slip_no, issue_date, pay_period, employee,
        gross_earnings, total_deductions,
        notes, logo_image, signature_role, signature_image, status
      ) VALUES (
        $1,$2,$3,$4,
        $5,$6,
        $7,$8,$9,$10,$11
      )
      ON CONFLICT (slip_no) DO UPDATE SET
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
      RETURNING id, slip_no, issue_date, pay_period, gross_earnings, total_deductions, net_salary, status
    `;

    const upsertVals = [
      slipNo,
      issueDate,
      payPeriod || null,
      employee || {},

      Number(grossEarnings || 0),
      Number(totalDeductions || 0),

      notes || null,
      logoImage || null,
      signatureRole || null,
      signatureImage || null,
      status || "pending",
    ];

    const slip = await client.query(upsertSql, upsertVals);
    const slipId = slip.rows[0].id;

    // 2) Replace earnings/deductions
    await client.query("DELETE FROM salary_earnings WHERE slip_id = $1", [slipId]);
    await client.query("DELETE FROM salary_deductions WHERE slip_id = $1", [slipId]);

    if (Array.isArray(earnings) && earnings.length > 0) {
      const eVals = [];
      const ePlaceholders = earnings.map((e, i) => {
        const base = i * 3;
        eVals.push(slipId, e.type || "", Number(e.amount || 0));
        return `($${base + 1}, $${base + 2}, $${base + 3})`;
      }).join(", ");
      const eSql = `INSERT INTO salary_earnings (slip_id, type, amount) VALUES ${ePlaceholders}`;
      await client.query(eSql, eVals);
    }

    if (Array.isArray(deductions) && deductions.length > 0) {
      const dVals = [];
      const dPlaceholders = deductions.map((d, i) => {
        const base = i * 3;
        dVals.push(slipId, d.type || "", Number(d.amount || 0));
        return `($${base + 1}, $${base + 2}, $${base + 3})`;
      }).join(", ");
      const dSql = `INSERT INTO salary_deductions (slip_id, type, amount) VALUES ${dPlaceholders}`;
      await client.query(dSql, dVals);
    }

    await client.query("COMMIT");
    res.json({ message: "Salary slip saved", slip: slip.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ error: "Failed to save salary slip" });
  } finally {
    client.release();
  }
});

export default router;
