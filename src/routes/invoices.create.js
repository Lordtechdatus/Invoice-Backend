// File: src/routes/invoices.create.js
import express from "express";
import { verifyToken } from "../middleware/auth.js";
import { enforceMonthlyQuota } from "../middleware/quota.js";
import { query, getClient } from "../config/db.js";

const router = express.Router();

/**
 * POST /api/invoices
 * Body expects (example):
 * {
 *   client_name: "Acme Corp",
 *   invoice_date: "2025-01-12",
 *   subtotal: 1000, tax_amount: 180, discount_amount: 0, total_amount: 1180,
 *   from_info: {...}, bill_to: {...}, notes: "...",
 *   logo_image: "data:image/png;base64,...", signature_image: "data:image/png;base64,...",
 *   items: [{ description, additional_details, rate, qty, taxable }]
 * }
 *
 * - Enforces monthly quota (free = 5 per month) via enforceMonthlyQuota("invoices")
 * - Generates a per-user, race-free invoice_no using invoice_counters (prefix 'INV', width 5)
 * - Inserts invoice + items in a transaction
 */
router.post("/", verifyToken, enforceMonthlyQuota("invoices"), async (req, res) => {
  const userId = req.user.id;

  const {
    client_name,
    invoice_date,
    subtotal = 0,
    tax_amount = 0,
    discount_amount = 0,
    total_amount = 0,
    from_info = null,
    bill_to = null,
    notes = null,
    logo_image = null,
    signature_image = null,
    items = [],
  } = req.body || {};

  const client = await getClient();
  try {
    await client.query("BEGIN");

    // 1) Lock per-user counter row so parallel requests don't collide
    const ctr = await client.query(
      `SELECT prefix, width, next_num
         FROM invoice_counters
        WHERE user_id = $1
        FOR UPDATE`,
      [userId]
    );

    let prefix = "INV";
    let width = 5;
    let nextNum = 1;

    if (ctr.rows.length) {
      ({ prefix, width, next_num: nextNum } = ctr.rows[0]);
    } else {
      await client.query(
        `INSERT INTO invoice_counters (user_id, prefix, width, next_num)
         VALUES ($1, $2, $3, $4)`,
        [userId, prefix, width, nextNum]
      );
    }

    const invoiceNo = `${prefix}${String(nextNum).padStart(width, "0")}`;

    // 2) Insert invoice header
    const inv = await client.query(
      `INSERT INTO invoices
         (user_id, invoice_no, client_name, invoice_date,
          subtotal, tax_amount, discount_amount, total_amount,
          from_info, bill_to, notes, logo_image, signature_image)
       VALUES
         ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING id, invoice_no, client_name, invoice_date, total_amount, amount_paid, balance_due, created_at`,
      [
        userId, invoiceNo, client_name, invoice_date,
        Number(subtotal), Number(tax_amount), Number(discount_amount), Number(total_amount),
        from_info, bill_to, notes, logo_image, signature_image
      ]
    );

    const invoiceId = inv.rows[0].id;

    // 3) Insert items (if any)
    if (Array.isArray(items) && items.length > 0) {
      const vals = [];
      const placeholders = items.map((it, i) => {
        const base = i * 6;
        vals.push(
          invoiceId,
          it.description || "",
          it.additional_details || "",
          Number(it.rate || 0),
          Number(it.qty || 1),
          it.taxable === false ? false : true
        );
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6})`;
      }).join(", ");

      await client.query(
        `INSERT INTO invoice_items (invoice_id, description, additional_details, rate, qty, taxable)
         VALUES ${placeholders}`,
        vals
      );
    }

    // 4) Bump counter
    await client.query(
      `UPDATE invoice_counters
          SET next_num = next_num + 1
        WHERE user_id = $1`,
      [userId]
    );

    await client.query("COMMIT");
    res.json({ invoice: inv.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    // If unique constraint on (user_id, invoice_no) fires, you can re-run or report error.
    res.status(500).json({ error: "Failed to create invoice" });
  } finally {
    client.release();
  }
});

export default router;
