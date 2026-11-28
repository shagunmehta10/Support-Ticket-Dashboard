import express from "express";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { google } from "googleapis";
import { User } from "../models/user.js";
import { SupportAccount } from "../models/supportAccount.js";

const router = express.Router();

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }
  return process.env.JWT_SECRET;
}

function createOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI,
  );
}

function getAllowedOrigins() {
  return [
    process.env.FRONTEND_URL,
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8501",
    "http://127.0.0.1:8501",
  ]
    .filter(Boolean)
    .map((value) => new URL(value).origin);
}

function requireSupportAuth(req, res, next) {
  try {
    const authorization = req.headers.authorization || "";
    const token = authorization.startsWith("Bearer ")
      ? authorization.slice(7)
      : "";

    if (!token) {
      return res.status(401).send({ error: "Please sign in first" });
    }

    const decoded = jwt.verify(token, getJwtSecret());

    if (!decoded.sub || decoded.type !== "support") {
      return res.status(401).send({ error: "Invalid login session" });
    }

    req.supportAccountId = decoded.sub;
    next();
  } catch (error) {
    return res.status(401).send({ error: "Invalid or expired login session" });
  }
}

router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      password.length < 8
    ) {
      return res.status(400).send({
        error: "Enter a valid name and email. Password must contain at least 8 characters.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = await SupportAccount.findOne({
      email: normalizedEmail,
    });

    if (existing) {
      return res.status(409).send({ error: "An account with this email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const account = await SupportAccount.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });

    return res.status(201).send({
      message: "Account created successfully. You can now sign in.",
      user: {
        id: account._id,
        name: account.name,
        email: account.email,
      },
    });
  } catch (error) {
    console.error("Registration error:", error);
    return res.status(500).send({ error: "Unable to create account" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).send({ error: "Email and password are required" });
    }

    const account = await SupportAccount.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!account || !(await bcrypt.compare(password, account.passwordHash))) {
      return res.status(401).send({ error: "Invalid email or password" });
    }

    const token = jwt.sign(
      { type: "support" },
      getJwtSecret(),
      { subject: account._id.toString(), expiresIn: "2h" },
    );

    return res.send({
      token,
      user: {
        id: account._id,
        name: account.name,
        email: account.email,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).send({ error: "Unable to sign in" });
  }
});

router.get("/me", requireSupportAuth, async (req, res) => {
  try {
    const account = await SupportAccount.findById(req.supportAccountId).select(
      "_id name email",
    );

    if (!account) {
      return res.status(401).send({ error: "Account not found" });
    }

    return res.send({
      user: {
        id: account._id,
        name: account.name,
        email: account.email,
      },
    });
  } catch (error) {
    return res.status(500).send({ error: "Unable to load account" });
  }
});

router.post("/google", requireSupportAuth, (req, res) => {
  try {
    const frontendUrl = process.env.FRONTEND_URL;

    if (!frontendUrl) {
      return res.status(500).send({ error: "Frontend URL is not configured" });
    }

    const redirectUrl =
      req.body?.redirect || `${frontendUrl}/#/dashboard`;

    const parsedRedirect = new URL(redirectUrl);

    if (!getAllowedOrigins().includes(parsedRedirect.origin)) {
      return res.status(400).send({ error: "Invalid redirect URL" });
    }

    const state = jwt.sign(
      {
        type: "gmail_oauth",
        supportAccountId: req.supportAccountId,
        redirectUrl: parsedRedirect.toString(),
        nonce: randomBytes(32).toString("hex"),
      },
      getJwtSecret(),
      { expiresIn: "10m" },
    );

    const oauth2Client = createOAuthClient();

    const authUrl = oauth2Client.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      state,
      scope: [
        "https://www.googleapis.com/auth/gmail.readonly",
        "https://www.googleapis.com/auth/gmail.send",
        "https://www.googleapis.com/auth/gmail.modify",
        "https://www.googleapis.com/auth/calendar.events.owned",
      ],
    });

    return res.send({ url: authUrl });
  } catch (error) {
    console.error("OAuth initialization error:", error);
    return res.status(500).send({ error: "Unable to initialize Google login" });
  }
});

router.get("/google/callback", async (req, res) => {
  const { code, state, error: oauthError } = req.query;

  if (oauthError) {
    return res.status(400).send({
      error: oauthError === "access_denied"
        ? "Google account connection was cancelled."
        : "Google authorization failed. Please try again.",
    });
  }

  if (!code || typeof code !== "string") {
    return res.status(400).send({ error: "Missing authorization code" });
  }

  try {
    if (!state || typeof state !== "string") {
      return res.status(403).send({ error: "Missing OAuth state" });
    }

    const decoded = jwt.verify(state, getJwtSecret());

    if (
      decoded.type !== "gmail_oauth" ||
      !decoded.supportAccountId ||
      !decoded.redirectUrl ||
      !decoded.nonce
    ) {
      return res.status(403).send({ error: "Invalid OAuth state" });
    }

    const redirectTarget = new URL(decoded.redirectUrl);

    if (!getAllowedOrigins().includes(redirectTarget.origin)) {
      return res.status(403).send({ error: "Invalid redirect URL" });
    }

    const account = await SupportAccount.findById(decoded.supportAccountId);

    if (!account) {
      return res.status(401).send({ error: "SupportHub account no longer exists" });
    }

    const oauth2Client = createOAuthClient();
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const gmail = google.gmail({
      version: "v1",
      auth: oauth2Client,
    });

    const profile = await gmail.users.getProfile({ userId: "me" });
    const email = profile.data.emailAddress?.toLowerCase();

    if (!email) {
      throw new Error("Google did not return a Gmail email address");
    }

    const existingUser = await User.findOne({ googleId: email });

    if (
      existingUser?.supportAccountId &&
      existingUser.supportAccountId.toString() !== account._id.toString()
    ) {
      return res.status(409).send({
        error: "This Gmail account is already linked to another SupportHub account.",
      });
    }

    if (!tokens.refresh_token && !existingUser?.refreshToken) {
      return res.status(400).send({
        error: "Google did not provide a refresh token. Revoke this app's Google access and connect again.",
      });
    }

    const update = {
      googleId: email,
      email,
      accessToken: tokens.access_token || existingUser?.accessToken,
      tokenExpiry:
        tokens.expiry_date ||
        existingUser?.tokenExpiry ||
        Date.now() + 3600000,
      supportAccountId: account._id,
    };

    if (tokens.refresh_token) {
      update.refreshToken = tokens.refresh_token;
    }

    const user = await User.findOneAndUpdate(
      { googleId: email },
      { $set: update },
      { upsert: true, new: true, runValidators: true },
    );

    const apiToken = jwt.sign(
      {
        type: "gmail",
        supportAccountId: account._id.toString(),
      },
      getJwtSecret(),
      { subject: user._id.toString(), expiresIn: "1h" },
    );

    redirectTarget.hash =
      `${redirectTarget.hash.includes("?") ? redirectTarget.hash + "&" : redirectTarget.hash + "?"}` +
      `auth_token=${encodeURIComponent(apiToken)}&email=${encodeURIComponent(email)}`;

    console.log("Google OAuth completed successfully for:", email);
    return res.redirect(redirectTarget.toString());
  } catch (error) {
    console.error("Google OAuth error:", error);
    return res.status(500).send({
      error: "Failed to complete Google OAuth. Please try again.",
    });
  }
});

export { router as authRouter };
