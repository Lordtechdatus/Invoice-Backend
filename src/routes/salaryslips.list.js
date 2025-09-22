import express from "express";
import { query } from "../config/db.js";

const router = express.Router();

/**
 * GET /api/salary-slips
 * Query params:
 *  - search: string (employee name)
 *  - status: 'pending' | 'paid'
 *  - from:   'YYYY-MM-DD'
 *  - to:     'YYYY-MM-DD'
 */
router.get("/", async (req, res) => {
  const { search, status, from, to } = req.query;

  const sql = `
    SELECT
      slip_no           AS id,
      COALESCE(employee->>'Name', '-') AS employee,
      issue_date        AS date,
      net_salary        AS "netPay",
      status
    FROM salary_slips
    WHERE
      ($1::text IS NULL OR LOWER(employee->>'Name') LIKE LOWER('%' || $1 || '%'))
      AND ($2::text IS NULL OR status = $2)
      AND ($3::date IS NULL OR issue_date >= $3)
      AND ($4::date IS NULL OR issue_date <= $4)
    ORDER BY issue_date DESC, slip_no DESC
  `;

  const params = [
    search?.trim() || null,
    status?.trim() || null,
    from || null,
    to || null,
  ];

  try {
    const result = await query(sql, params);
    res.json({ slips: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load salary slips" });
  }
});

export default router;
