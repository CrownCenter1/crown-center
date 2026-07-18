import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq, or } from "drizzle-orm";
import crypto from "crypto";
import { OAuth2Client } from "google-auth-library";

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const router = Router();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "crown_salt_2024").digest("hex");
}

function formatUser(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    address: user.address,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function generateToken(userId: number): string {
  return Buffer.from(`${userId}:${Date.now()}:crown_secret`).toString("base64");
}

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "Email and password required" });
    return;
  }

  const users = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
  if (users.length === 0) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const user = users[0];
  const passwordHash = hashPassword(password);
  if (user.passwordHash !== passwordHash) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = generateToken(user.id);
  res.json({ user: formatUser(user), token });
});

router.post("/register", async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    res.status(400).json({ error: "Name, email and password required" });
    return;
  }

  const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
  if (existing.length > 0) {
    res.status(409).json({ error: "Email already registered" });
    return;
  }

  const passwordHash = hashPassword(password);
  const [user] = await db.insert(usersTable).values({ name, email, passwordHash, role: "user" }).returning();
  const token = generateToken(user.id);
  res.status(201).json({ user: formatUser(user), token });
});

router.post("/google-token", async (req, res) => {
  const { googleId, email, name } = req.body;
  if (!googleId || !email) {
    res.status(400).json({ error: "Google info required" });
    return;
  }

  try {
    const existing = await db
      .select()
      .from(usersTable)
      .where(or(eq(usersTable.googleId, googleId), eq(usersTable.email, email)))
      .limit(1);

    let user = existing[0];

    if (!user) {
      const [created] = await db
        .insert(usersTable)
        .values({ name: name || email.split("@")[0], email, googleId, role: "user" })
        .returning();
      user = created;
    } else if (!user.googleId) {
      await db.update(usersTable).set({ googleId }).where(eq(usersTable.id, user.id));
      user = { ...user, googleId };
    }

    const token = generateToken(user.id);
    res.json({ user: formatUser(user), token });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/google", async (req, res) => {
  const { credential } = req.body;
  if (!credential) {
    res.status(400).json({ error: "Google credential required" });
    return;
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      res.status(401).json({ error: "Invalid Google token" });
      return;
    }

    const { sub: googleId, email, name } = payload;

    const existing = await db
      .select()
      .from(usersTable)
      .where(or(eq(usersTable.googleId, googleId), eq(usersTable.email, email)))
      .limit(1);

    let user = existing[0];

    if (!user) {
      const [created] = await db
        .insert(usersTable)
        .values({ name: name || email.split("@")[0], email, googleId, role: "user" })
        .returning();
      user = created;
    } else if (!user.googleId) {
      await db.update(usersTable).set({ googleId }).where(eq(usersTable.id, user.id));
    }

    const token = generateToken(user.id);
    res.json({ user: formatUser(user), token });
  } catch {
    res.status(401).json({ error: "Google authentication failed" });
  }
});

router.post("/logout", (_req, res) => {
  res.status(204).end();
});

export default router;
