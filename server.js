const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = process.env.PORT || 3456;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const SESSION_COOKIE_NAME = 'pocketflow_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const DEFAULT_CATEGORIES = [
  { id: 'petrol', name: 'Petrol', icon: '⛽', color: '#f97316' },
  { id: 'smokes', name: 'Smokes', icon: '🚬', color: '#a855f7' },
  { id: 'food', name: 'Food', icon: '🍔', color: '#22c55e' },
  { id: 'tea-coffee', name: 'Tea & Coffee', icon: '☕', color: '#eab308' },
  { id: 'travel', name: 'Travel', icon: '🚕', color: '#3b82f6' },
  { id: 'shopping', name: 'Shopping', icon: '🛍️', color: '#ec4899' },
  { id: 'bills', name: 'Bills', icon: '🧾', color: '#06b6d4' },
  { id: 'entertainment', name: 'Entertainment', icon: '🎬', color: '#f43f5e' },
  { id: 'health', name: 'Health', icon: '💊', color: '#10b981' },
  { id: 'other', name: 'Other', icon: '📦', color: '#64748b' }
];

function createEmptyUserWorkspace() {
  return {
    expenses: [],
    categories: structuredClone(DEFAULT_CATEGORIES),
    settings: {
      currency: '₹',
      monthlyBudget: 0
    }
  };
}

function createEmptyDb() {
  return {
    users: [],
    userData: {},
    sessions: {}
  };
}

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(createEmptyDb(), null, 2), 'utf8');
  }
}

function readDb() {
  ensureDb();
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      userData: parsed.userData && typeof parsed.userData === 'object' ? parsed.userData : {},
      sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {}
    };
  } catch {
    return createEmptyDb();
  }
}

function writeDb(db) {
  ensureDb();
  const tempFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tempFile, DB_FILE);
}

function getUserWorkspace(db, userId) {
  if (!db.userData[userId]) {
    db.userData[userId] = createEmptyUserWorkspace();
  }
  const ws = db.userData[userId];
  return {
    expenses: Array.isArray(ws.expenses) ? ws.expenses : [],
    categories: Array.isArray(ws.categories) && ws.categories.length
      ? ws.categories
      : structuredClone(DEFAULT_CATEGORIES),
    settings: {
      currency: ws.settings?.currency || '₹',
      monthlyBudget: Number(ws.settings?.monthlyBudget) || 0
    }
  };
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = decodeURIComponent(part.slice(eq + 1).trim());
    cookies[key] = val;
  }
  return cookies;
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}

function verifyPassword(password, salt, expectedHash) {
  if (!salt || !expectedHash) return false;
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function normalizeUsername(raw) {
  return String(raw || '').trim().toLowerCase();
}

function isValidUsername(username) {
  return /^[a-z0-9._-]{3,32}$/.test(username);
}

function buildSessionCookie(token, maxAgeSeconds) {
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${maxAgeSeconds}`
  ].join('; ');
}

function issueSessionForUser(db, user) {
  const nowMs = Date.now();
  for (const [k, s] of Object.entries(db.sessions)) {
    if (nowMs > s.expiresAt) delete db.sessions[k];
  }
  const rawToken = crypto.randomBytes(32).toString('hex');
  db.sessions[hashToken(rawToken)] = {
    userId: user.id,
    username: user.username,
    createdAt: nowMs,
    expiresAt: nowMs + SESSION_TTL_MS
  };
  return rawToken;
}

function getAuthenticatedSession(req, db) {
  const cookies = parseCookies(req);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const session = db.sessions[tokenHash];
  if (!session) return null;

  if (Date.now() > session.expiresAt) {
    delete db.sessions[tokenHash];
    writeDb(db);
    return null;
  }

  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;

  return { tokenHash, session, user };
}

function validateExpenseInput(body) {
  const amount = Number(body.amount);
  const year = Number(body.year);
  const month = Number(body.month);
  const day = Number(body.day);
  const hour = Number(body.hour);
  const minute = body.minute !== undefined ? Number(body.minute) : 0;
  const categoryId = String(body.categoryId || '').trim();
  const note = String(body.note || '').trim().slice(0, 200);

  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: 'Amount must be a positive number' };
  }
  if (!Number.isInteger(year) || year < 1970 || year > 2100) {
    return { error: 'Valid year is required' };
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return { error: 'Valid month (1-12) is required' };
  }
  const daysInMonth = new Date(year, month, 0).getDate();
  if (!Number.isInteger(day) || day < 1 || day > daysInMonth) {
    return { error: `Valid day (1-${daysInMonth}) is required` };
  }
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    return { error: 'Valid hour (0-23) is required' };
  }
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
    return { error: 'Valid minute (0-59) is required' };
  }
  if (!categoryId) {
    return { error: 'Category is required' };
  }

  return {
    value: {
      amount: Math.round(amount * 100) / 100,
      year,
      month,
      day,
      hour,
      minute,
      categoryId,
      note
    }
  };
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function serveStatic(req, res, pathname) {
  let relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  relPath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, relPath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  try {
    // --- Auth Routes ---
    if (pathname === '/api/auth/me' && req.method === 'GET') {
      const db = readDb();
      const auth = getAuthenticatedSession(req, db);
      if (!auth) {
        return sendJson(res, 200, { authenticated: false });
      }
      return sendJson(res, 200, {
        authenticated: true,
        user: {
          id: auth.user.id,
          username: auth.user.username,
          name: auth.user.name
        }
      });
    }

    if (pathname === '/api/auth/register' && req.method === 'POST') {
      const body = await parseBody(req);
      const username = normalizeUsername(body.username);
      const password = String(body.password || '');
      const name = String(body.name || '').trim().slice(0, 48) || username;

      if (!isValidUsername(username)) {
        return sendJson(res, 400, {
          error: 'Username must be 3-32 characters (letters, numbers, ".", "_", or "-").'
        });
      }
      if (password.length < 6 || password.length > 128) {
        return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
      }

      const db = readDb();
      if (db.users.some((u) => u.username === username)) {
        return sendJson(res, 409, { error: 'That username is already taken. Try another or sign in.' });
      }

      const nowIso = new Date().toISOString();
      const salt = crypto.randomBytes(16).toString('hex');
      const user = {
        id: crypto.randomUUID(),
        username,
        name,
        passwordSalt: salt,
        passwordHash: hashPassword(password, salt),
        createdAt: nowIso,
        lastLoginAt: nowIso
      };
      db.users.push(user);
      db.userData[user.id] = createEmptyUserWorkspace();

      const rawToken = issueSessionForUser(db, user);
      writeDb(db);

      return sendJson(
        res,
        201,
        { user: { id: user.id, username: user.username, name: user.name } },
        { 'Set-Cookie': buildSessionCookie(rawToken, Math.floor(SESSION_TTL_MS / 1000)) }
      );
    }

    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const body = await parseBody(req);
      const username = normalizeUsername(body.username);
      const password = String(body.password || '');

      if (!username || !password) {
        return sendJson(res, 400, { error: 'Username and password are required.' });
      }

      const db = readDb();
      const user = db.users.find((u) => u.username === username);
      if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
        return sendJson(res, 401, { error: 'Invalid username or password.' });
      }

      user.lastLoginAt = new Date().toISOString();
      getUserWorkspace(db, user.id);
      const rawToken = issueSessionForUser(db, user);
      writeDb(db);

      return sendJson(
        res,
        200,
        { user: { id: user.id, username: user.username, name: user.name } },
        { 'Set-Cookie': buildSessionCookie(rawToken, Math.floor(SESSION_TTL_MS / 1000)) }
      );
    }

    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      const db = readDb();
      const auth = getAuthenticatedSession(req, db);
      if (auth) {
        delete db.sessions[auth.tokenHash];
        writeDb(db);
      }
      return sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': buildSessionCookie('', 0) }
      );
    }

    // --- Protected Per-User API Routes ---
    if (pathname.startsWith('/api/')) {
      const db = readDb();
      const auth = getAuthenticatedSession(req, db);
      if (!auth) {
        return sendJson(res, 401, { error: 'Authentication required' });
      }

      const userId = auth.user.id;
      const ws = getUserWorkspace(db, userId);

      if (pathname === '/api/auth/profile' && req.method === 'PUT') {
        const body = await parseBody(req);
        const name = String(body.name || '').trim().slice(0, 48);
        if (!name) return sendJson(res, 400, { error: 'Name cannot be empty' });
        auth.user.name = name;
        writeDb(db);
        return sendJson(res, 200, { id: auth.user.id, username: auth.user.username, name: auth.user.name });
      }

      if (pathname === '/api/state' && req.method === 'GET') {
        return sendJson(res, 200, ws);
      }

      if (pathname === '/api/expenses' && req.method === 'POST') {
        const body = await parseBody(req);
        const { error, value } = validateExpenseInput(body);
        if (error) return sendJson(res, 400, { error });

        const now = new Date().toISOString();
        const expense = {
          id: crypto.randomUUID(),
          ...value,
          createdAt: now,
          updatedAt: now
        };
        ws.expenses.push(expense);
        db.userData[userId] = ws;
        writeDb(db);
        return sendJson(res, 201, expense);
      }

      if (pathname.startsWith('/api/expenses/') && req.method === 'PUT') {
        const id = decodeURIComponent(pathname.slice('/api/expenses/'.length));
        const body = await parseBody(req);
        const { error, value } = validateExpenseInput(body);
        if (error) return sendJson(res, 400, { error });

        const index = ws.expenses.findIndex((e) => e.id === id);
        if (index === -1) return sendJson(res, 404, { error: 'Expense not found' });

        ws.expenses[index] = {
          ...ws.expenses[index],
          ...value,
          updatedAt: new Date().toISOString()
        };
        db.userData[userId] = ws;
        writeDb(db);
        return sendJson(res, 200, ws.expenses[index]);
      }

      if (pathname.startsWith('/api/expenses/') && req.method === 'DELETE') {
        const id = decodeURIComponent(pathname.slice('/api/expenses/'.length));
        const next = ws.expenses.filter((e) => e.id !== id);
        if (next.length === ws.expenses.length) {
          return sendJson(res, 404, { error: 'Expense not found' });
        }
        ws.expenses = next;
        db.userData[userId] = ws;
        writeDb(db);
        return sendJson(res, 200, { deleted: id });
      }

      if (pathname === '/api/categories' && req.method === 'POST') {
        const body = await parseBody(req);
        const name = String(body.name || '').trim().slice(0, 32);
        const icon = String(body.icon || '🏷️').trim().slice(0, 8);
        const color = /^#[0-9a-fA-F]{6}$/.test(String(body.color || ''))
          ? body.color
          : '#6366f1';

        if (!name) return sendJson(res, 400, { error: 'Category name is required' });

        const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cat';
        let id = slugBase;
        let suffix = 1;
        while (ws.categories.some((c) => c.id === id)) {
          id = `${slugBase}-${suffix++}`;
        }

        const category = { id, name, icon, color };
        ws.categories.push(category);
        db.userData[userId] = ws;
        writeDb(db);
        return sendJson(res, 201, category);
      }

      if (pathname.startsWith('/api/categories/') && req.method === 'DELETE') {
        const id = decodeURIComponent(pathname.slice('/api/categories/'.length));
        if (ws.categories.length <= 1) {
          return sendJson(res, 400, { error: 'Cannot delete the last category' });
        }
        const exists = ws.categories.some((c) => c.id === id);
        if (!exists) return sendJson(res, 404, { error: 'Category not found' });

        ws.categories = ws.categories.filter((c) => c.id !== id);
        const fallbackCat = ws.categories.find((c) => c.id === 'other') || ws.categories[0];
        let reassignedCount = 0;
        for (const exp of ws.expenses) {
          if (exp.categoryId === id) {
            exp.categoryId = fallbackCat.id;
            reassignedCount += 1;
          }
        }
        db.userData[userId] = ws;
        writeDb(db);
        return sendJson(res, 200, {
          deleted: id,
          reassignedTo: fallbackCat.id,
          reassignedCount
        });
      }

      if (pathname === '/api/settings' && req.method === 'PUT') {
        const body = await parseBody(req);
        if (body.currency && typeof body.currency === 'string') {
          ws.settings.currency = body.currency.trim().slice(0, 5) || '₹';
        }
        if (body.monthlyBudget !== undefined) {
          const budget = Number(body.monthlyBudget);
          ws.settings.monthlyBudget = Number.isFinite(budget) && budget >= 0 ? budget : 0;
        }
        db.userData[userId] = ws;
        writeDb(db);
        return sendJson(res, 200, ws.settings);
      }

      if (pathname === '/api/import' && req.method === 'POST') {
        const body = await parseBody(req);
        if (!Array.isArray(body.expenses)) {
          return sendJson(res, 400, { error: 'Invalid backup format' });
        }
        const validExpenses = [];
        for (const item of body.expenses) {
          const check = validateExpenseInput(item);
          if (!check.error) {
            validExpenses.push({
              id: typeof item.id === 'string' && item.id ? item.id : crypto.randomUUID(),
              ...check.value,
              createdAt: item.createdAt || new Date().toISOString(),
              updatedAt: item.updatedAt || new Date().toISOString()
            });
          }
        }
        ws.expenses = validExpenses;
        if (Array.isArray(body.categories) && body.categories.length) {
          ws.categories = body.categories;
        }
        if (body.settings) {
          ws.settings = {
            currency: body.settings.currency || ws.settings.currency,
            monthlyBudget: Number(body.settings.monthlyBudget) || 0
          };
        }
        db.userData[userId] = ws;
        writeDb(db);
        return sendJson(res, 200, ws);
      }

      return sendJson(res, 404, { error: 'Not found' });
    }

    if (req.method === 'GET') {
      return serveStatic(req, res, pathname);
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
});

function getLanUrls(port) {
  const urls = [];
  const nets = os.networkInterfaces();
  for (const ifaces of Object.values(nets)) {
    if (!ifaces) continue;
    for (const iface of ifaces) {
      if (iface.family === 'IPv4' && !iface.internal) {
        urls.push(`http://${iface.address}:${port}`);
      }
    }
  }
  return urls;
}

ensureDb();
server.listen(PORT, '0.0.0.0', () => {
  console.log(`PocketFlow Expense Tracker running locally at http://127.0.0.1:${PORT}`);
  const lanUrls = getLanUrls(PORT);
  if (lanUrls.length) {
    console.log(`Network / Mobile URLs: ${lanUrls.join(', ')}`);
  }
});
