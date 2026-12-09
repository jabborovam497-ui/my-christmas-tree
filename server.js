import express from "express";
import Database from "better-sqlite3";
import crypto from "node:crypto";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config();
const app = express();
const db = new Database("trees.db");
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BOT_TOKEN = process.env.BOT_TOKEN || "";

db.exec(`
  CREATE TABLE IF NOT EXISTS trees (
    owner_id TEXT PRIMARY KEY,
    owner_name TEXT NOT NULL,
    decorations TEXT NOT NULL DEFAULT '[]',
    wishes TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);

app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public")));

function validateTelegramInitData(initData) {
  if (!BOT_TOKEN || !initData) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const authDate = Number(params.get("auth_date") || 0);
  if (!authDate || Date.now() / 1000 - authDate > 86400) return null;

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = crypto.createHmac("sha256", "WebAppData").update(BOT_TOKEN).digest();
  const calculated = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  const a = Buffer.from(calculated, "hex");
  const b = Buffer.from(hash, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    return JSON.parse(params.get("user") || "null");
  } catch {
    return null;
  }
}

function getUser(req, res) {
  const user = validateTelegramInitData(req.body?.initData || req.query?.initData);
  if (!user?.id) {
    res.status(401).json({ error: "Telegram orqali oching yoki bot tokenini sozlang." });
    return null;
  }
  return user;
}

function ensureTree(user) {
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || "Do‘stim";
  db.prepare(`
    INSERT OR IGNORE INTO trees (owner_id, owner_name) VALUES (?, ?)
  `).run(String(user.id), name);
  return db.prepare("SELECT * FROM trees WHERE owner_id = ?").get(String(user.id));
}

function publicTree(row) {
  return {
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    decorations: JSON.parse(row.decorations),
    wishes: JSON.parse(row.wishes)
  };
}

app.post("/api/me", (req, res) => {
  const user = getUser(req, res);
  if (!user) return;
  res.json(publicTree(ensureTree(user)));
});

app.get("/api/tree/:id", (req, res) => {
  const row = db.prepare("SELECT * FROM trees WHERE owner_id = ?").get(String(req.params.id));
  if (!row) return res.status(404).json({ error: "Archa topilmadi." });
  res.json(publicTree(row));
});

app.post("/api/decorate", (req, res) => {
  const user = getUser(req, res);
  if (!user) return;
  const ownerId = String(req.body.ownerId || user.id);
  const tree = db.prepare("SELECT * FROM trees WHERE owner_id = ?").get(ownerId);
  if (!tree) return res.status(404).json({ error: "Archa topilmadi." });
  const allowed = new Set(["gold-ball", "red-ball", "silver-ball", "star", "snowflake", "bell", "bow", "light"]);
  const kind = req.body.kind;
  if (!allowed.has(kind)) return res.status(400).json({ error: "Noma’lum bezak." });

  const decorations = JSON.parse(tree.decorations);
  if (decorations.length >= 120) return res.status(400).json({ error: "Archa bezaklarga to‘ldi." });
  decorations.push({
    id: crypto.randomUUID(),
    kind,
    x: Math.max(8, Math.min(92, Number(req.body.x) || 50)),
    y: Math.max(8, Math.min(92, Number(req.body.y) || 50)),
    by: [user.first_name, user.last_name].filter(Boolean).join(" ") || "Do‘stim"
  });
  db.prepare("UPDATE trees SET decorations = ? WHERE owner_id = ?")
    .run(JSON.stringify(decorations), ownerId);
  res.json({ decorations });
});

app.post("/api/wish", (req, res) => {
  const user = getUser(req, res);
  if (!user) return;
  const ownerId = String(req.body.ownerId || "");
  const row = db.prepare("SELECT * FROM trees WHERE owner_id = ?").get(ownerId);
  if (!row) return res.status(404).json({ error: "Archa topilmadi." });
  const message = String(req.body.message || "").trim().slice(0, 180);
  if (!message) return res.status(400).json({ error: "Tilak matnini kiriting." });

  const wishes = JSON.parse(row.wishes);
  if (wishes.length >= 300) return res.status(400).json({ error: "Tilaklar limiti to‘ldi." });
  wishes.push({
    id: crypto.randomUUID(),
    message,
    by: req.body.anonymous ? "Anonim do‘st" :
      ([user.first_name, user.last_name].filter(Boolean).join(" ") || "Do‘stim"),
    createdAt: new Date().toISOString()
  });
  db.prepare("UPDATE trees SET wishes = ? WHERE owner_id = ?")
    .run(JSON.stringify(wishes), ownerId);
  res.json({ ok: true });
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));


async function telegram(method, payload = {}) {
  if (!BOT_TOKEN) return null;
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!data.ok) throw new Error(data.description || `Telegram API error: ${method}`);
  return data.result;
}

async function startTelegramBot() {
  if (!BOT_TOKEN || !process.env.PUBLIC_URL) {
    console.log("Telegram bot polling skipped: set BOT_TOKEN and PUBLIC_URL in .env");
    return;
  }

  const webAppUrl = process.env.PUBLIC_URL.replace(/\/+$/, "");
  try {
    await telegram("setChatMenuButton", {
      menu_button: {
        type: "web_app",
        text: "Archamni ochish",
        web_app: { url: webAppUrl }
      }
    });
    console.log("Telegram Mini App menu button configured.");
  } catch (error) {
    console.error("Could not configure Mini App menu button:", error.message);
  }

  let offset = 0;
  while (true) {
    try {
      const updates = await telegram("getUpdates", {
        offset,
        timeout: 25,
        allowed_updates: ["message"]
      });
      for (const update of updates || []) {
        offset = update.update_id + 1;
        const message = update.message;
        if (!message?.text || !message.chat?.id) continue;

        const chatId = message.chat.id;
        const command = message.text.trim().split(/\s+/)[0].split("@")[0];

        if (command === "/start" || command === "/help") {
          const firstName = message.from?.first_name || "Do‘stim";
          const greeting = `Salom, ${firstName}! 🎄\\n\\nMy Christmas Tree’ga xush kelibsan. O‘z archangni yarat, do‘stlaringni taklif qil va bir-biringizga tilaklar qoldiring.`;
          await telegram("sendMessage", {
            chat_id: chatId,
            text: greeting,
            reply_markup: {
              inline_keyboard: [[{
                text: "🎄 Archamni ochish",
                web_app: { url: webAppUrl }
              }]]
            }
          });
        }
      }
    } catch (error) {
      console.error("Telegram polling error:", error.message);
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
}

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`My Christmas Tree running on port ${port}`));
startTelegramBot();
