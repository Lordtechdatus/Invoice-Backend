// src/routes/invoices.js
import express from "express";
import { query } from "../config/db.js";

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const {
      id,                 // from UI: invoiceInfo.number (used as invoice_no)
      client,             // billTo.name
      date,               // invoiceInfo.date (yyyy-mm-dd)
      currency,
      subtotal,
      taxAmount,
      discountAmount,
      total,
      from,
      billTo,
      notes,
      logoImage,
      signatureImage,
      items               // [{ description, additionalDetails, rate, qty, tax }]
    } = req.body;

    // 1) Insert invoice
    const insertInvoiceSql = `
      INSERT INTO invoices (
        invoice_no, client_name, invoice_date, currency,
        subtotal, tax_amount, discount_amount, total_amount,
        from_info, bill_to, notes, logo_image, signature_image
      ) VALUES (
        $1,$2,$3,$4,
        $5,$6,$7,$8,
        $9,$10,$11,$12,$13
      )
      ON CONFLICT (invoice_no) DO UPDATE
        SET client_name = EXCLUDED.client_name,
            invoice_date = EXCLUDED.invoice_date,
            currency = EXCLUDED.currency,
            subtotal = EXCLUDED.subtotal,
            tax_amount = EXCLUDED.tax_amount,
            discount_amount = EXCLUDED.discount_amount,
            total_amount = EXCLUDED.total_amount,
            from_info = EXCLUDED.from_info,
            bill_to = EXCLUDED.bill_to,
            notes = EXCLUDED.notes,
            logo_image = EXCLUDED.logo_image,
            signature_image = EXCLUDED.signature_image
      RETURNING id, invoice_no, client_name, invoice_date, total_amount, amount_paid, balance_due;
    `;

    const invoiceValues = [
      id,                       // invoice_no (from UI: invoiceInfo.number)
      client,                   // client_name
      date,                     // yyyy-mm-dd
      currency || "INR",
      Number(subtotal || 0),
      Number(taxAmount || 0),
      Number(discountAmount || 0),
      Number(total || 0),
      from || null,
      billTo || null,
      notes || null,
      logoImage || null,
      signatureImage || null
    ];

    const inv = await query(insertInvoiceSql, invoiceValues);
    const invoiceId = inv.rows[0].id;

    // 2) Insert items (if provided)
    if (Array.isArray(items) && items.length > 0) {
      const cols = ["invoice_id", "description", "additional_details", "rate", "qty", "taxable"];
      const values = [];
      const placeholders = items.map((it, idx) => {
        const base = idx * 6;
        values.push(
          invoiceId,
          it.description || "",
          it.additionalDetails || "",
          Number(it.rate || 0),
          Number(it.qty || 1),
          Boolean(it.tax !== false) // default true
        );
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6})`;
      }).join(", ");

      const insertItemsSql = `
        INSERT INTO invoice_items (${cols.join(", ")})
        VALUES ${placeholders}
        RETURNING id
      `;
      await query(insertItemsSql, values);
    }

    res.json({
      message: "Invoice saved",
      invoice: inv.rows[0]
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save invoice" });
  }
});

export default router;
