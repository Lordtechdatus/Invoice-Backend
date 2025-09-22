// File: src/routes/invoice.list.js
import express from "express";
import { query } from "../config/db.js";

const router = express.Router();

/**
 * GET /api/invoices
 * Query params (all optional):
 *  - search: string (client name, case-insensitive)
 *  - status: 'outstanding' | 'paid'
 *  - from:   'YYYY-MM-DD'  (invoice_date >= from)
 *  - to:     'YYYY-MM-DD'  (invoice_date <= to)
 *
 * Returns:
 * [{ id, client, date, balanceDue, status }]
 */
router.get("/", async (req, res) => {
  const { search, status, from, to } = req.query;

  // We derive status from balance_due so your DB stays the single source of truth.
  const sql = `
    SELECT
      invoice_no                         AS id,
      client_name                        AS client,
      invoice_date                       AS date,
      balance_due                        AS "balanceDue",
      CASE WHEN balance_due <= 0 THEN 'paid' ELSE 'outstanding' END AS status
    FROM invoices
    WHERE
      ($1::text IS NULL OR LOWER(client_name) LIKE LOWER('%' || $1 || '%'))
      AND (
        $2::text IS NULL OR
        ($2 = 'paid' AND balance_due <= 0) OR
        ($2 = 'outstanding' AND balance_due > 0)
      )
      AND ($3::date IS NULL OR invoice_date >= $3)
      AND ($4::date IS NULL OR invoice_date <= $4)
    ORDER BY invoice_date DESC, invoice_no DESC
  `;

  const params = [
    (search || "").trim() || null,
    (status || "").trim() || null,
    from || null,
    to || null,
  ];

  try {
    const result = await query(sql, params);
    res.json({ invoices: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load invoices" });
  }
});

export default router;
