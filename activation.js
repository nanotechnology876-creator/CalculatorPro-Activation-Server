const express = require("express");
const Database = require("better-sqlite3");
const crypto = require("crypto");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN;

if (!ADMIN_TOKEN) {
  throw new Error("ADMIN_TOKEN is missing");
}

const db = new Database(process.env.DB_FILE || "activation.db");

db.exec(`
CREATE TABLE IF NOT EXISTS codes (
  code TEXT PRIMARY KEY,
  product TEXT NOT NULL,
  device_id TEXT,
  created_at TEXT NOT NULL,
  activated_at TEXT
);
`);

const products = [
  "theme-purple",
  "theme-gold",
  "remove-ads"
];

app.get("/health", (req, res) => {
  res.json({ status: "online" });
});

app.post("/admin/generate", (req, res) => {
  if (req.headers["x-admin-token"] !== ADMIN_TOKEN) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const product = req.body.product;
  const count = Number(req.body.count || 1);

  if (!products.includes(product)) {
    return res.status(400).json({ error: "Invalid product" });
  }

  if (!Number.isInteger(count) || count < 1 || count > 100) {
    return res.status(400).json({ error: "Invalid count" });
  }

  const codes = [];
  const insert = db.prepare(`
    INSERT INTO codes (code, product, created_at)
    VALUES (?, ?, ?)
  `);

  const createCodes = db.transaction(() => {
    for (let i = 0; i < count; i++) {
      const part = () => crypto.randomBytes(3).toString("hex").toUpperCase();
      const code = `CP-${part()}-${part()}`;

      insert.run(code, product, new Date().toISOString());
      codes.push(code);
    }
  });

  createCodes();
  res.json({ success: true, product, codes });
});

app.post("/api/redeem", (req, res) => {
  const { code, deviceId } = req.body;

  if (
    typeof code !== "string" ||
    typeof deviceId !== "string" ||
    !code.trim() ||
    !deviceId.trim()
  ) {
    return res.status(400).json({ error: "Missing code or deviceId" });
  }

  const item = db.prepare(
    "SELECT * FROM codes WHERE code = ?"
  ).get(code.trim().toUpperCase());

  if (!item) {
    return res.status(404).json({ error: "Invalid code" });
  }

  if (item.device_id && item.device_id !== deviceId) {
    return res.status(403).json({ error: "Code already used on another device" });
  }

  if (!item.device_id) {
    db.prepare(`
      UPDATE codes
      SET device_id = ?, activated_at = ?
      WHERE code = ?
    `).run(deviceId, new Date().toISOString(), item.code);
  }

  res.json({
    success: true,
    product: item.product,
    message: "Activation successful"
  });
});

app.listen(PORT, () => {
  console.log(`Activation server running on port ${PORT}`);
});
