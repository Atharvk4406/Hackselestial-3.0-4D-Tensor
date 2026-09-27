const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const User = require("../models/User");
const Session = require("../models/Session");
const { isDatabaseConnected } = require("../config/database");

const SESSION_DAYS = 7;
const LOCAL_STORE_PATH = path.join(__dirname, "../../data/auth-store.json");

function readLocalStore() {
  try {
    return JSON.parse(fs.readFileSync(LOCAL_STORE_PATH, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return { users: [], sessions: [] };
  }
}

function writeLocalStore(store) {
  fs.mkdirSync(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  fs.writeFileSync(LOCAL_STORE_PATH, `${JSON.stringify(store, null, 2)}\n`, "utf8");
}

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");
    crypto.scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) return reject(error);
      resolve(`scrypt:${salt}:${derivedKey.toString("hex")}`);
    });
  });
}

function verifyPassword(password, stored) {
  return new Promise((resolve, reject) => {
    const [, salt, expectedHex] = String(stored).split(":");
    crypto.scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) return reject(error);
      const expected = Buffer.from(expectedHex, "hex");
      resolve(expected.length === derivedKey.length && crypto.timingSafeEqual(expected, derivedKey));
    });
  });
}

function tokenHash(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function publicUser(user) {
  const uid = String(user._id || user.id);
  return { id: uid, _id: uid, name: user.name, email: user.email };
}

async function createSession(user) {
  const token = crypto.randomBytes(32).toString("base64url");
  if (!isDatabaseConnected()) {
    const store = readLocalStore();
    store.sessions.push({ userId: user.id, tokenHash: tokenHash(token), expiresAt: new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString() });
    writeLocalStore(store);
    return { token, user: publicUser(user) };
  }
  await Session.create({ userId: user._id, tokenHash: tokenHash(token), expiresAt: new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000) });
  return { token, user: publicUser(user) };
}

async function signup({ name, email, password }) {
  if (!name || !email || !password || password.length < 8) {
    const error = new Error("name, email, and a password of at least 8 characters are required");
    error.code = "INVALID_SIGNUP";
    throw error;
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (!isDatabaseConnected()) {
    const store = readLocalStore();
    if (store.users.some((user) => user.email === normalizedEmail)) {
      const error = new Error("An account with this email already exists");
      error.code = "EMAIL_IN_USE";
      throw error;
    }
    const user = { id: crypto.randomUUID(), name: name.trim(), email: normalizedEmail, passwordHash: await hashPassword(password) };
    store.users.push(user);
    writeLocalStore(store);
    return createSession(user);
  }
  if (await User.findOne({ email: normalizedEmail })) {
    const error = new Error("An account with this email already exists");
    error.code = "EMAIL_IN_USE";
    throw error;
  }
  const user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash: await hashPassword(password) });
  return createSession(user);
}

async function login({ email, password }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!isDatabaseConnected()) {
    const store = readLocalStore();
    const user = store.users.find((candidate) => candidate.email === normalizedEmail);
    if (!user || !(await verifyPassword(password || "", user.passwordHash))) {
      const error = new Error("Invalid email or password");
      error.code = "INVALID_CREDENTIALS";
      throw error;
    }
    return createSession(user);
  }
  const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");
  if (!user || !(await verifyPassword(password || "", user.passwordHash))) {
    const error = new Error("Invalid email or password");
    error.code = "INVALID_CREDENTIALS";
    throw error;
  }
  return createSession(user);
}

async function getUserForToken(token) {
  if (!token) return null;
  if (!isDatabaseConnected()) {
    const store = readLocalStore();
    const session = store.sessions.find((candidate) => candidate.tokenHash === tokenHash(token) && new Date(candidate.expiresAt) > new Date());
    if (!session) return null;
    const u = store.users.find((candidate) => candidate.id === session.userId);
    return u ? { ...u, _id: u.id } : null;
  }
  const session = await Session.findOne({ tokenHash: tokenHash(token), expiresAt: { $gt: new Date() } }).populate("userId");
  return session?.userId || null;
}

async function logout(token) {
  if (!token) return;
  if (!isDatabaseConnected()) {
    const store = readLocalStore();
    store.sessions = store.sessions.filter((session) => session.tokenHash !== tokenHash(token));
    writeLocalStore(store);
    return;
  }
  await Session.deleteOne({ tokenHash: tokenHash(token) });
}

module.exports = { signup, login, getUserForToken, logout, publicUser };
