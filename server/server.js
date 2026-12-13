import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_USERS, INITIAL_DRIVERS, INITIAL_PRODUCTS, STORES, CUSTOMER_POS, CATEGORIES, INITIAL_ASSISTANT_KNOWLEDGE } from '../client/src/data.js';
import { config } from './config.js';
import * as database from './database.mysql.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const port = config.port;
const freshState = () => ({
  users: INITIAL_USERS, drivers: INITIAL_DRIVERS, products: INITIAL_PRODUCTS,
  orders: [], cart: [], sessionId: null, nextOrderId: 101, dispatchMode: 'auto',
  stores: STORES, customerPos: CUSTOMER_POS, assistantKnowledge: INITIAL_ASSISTANT_KNOWLEDGE,
  settings: { deliveryFeePerStore: 2, driverPayoutPerOrder: 2, minimumOrderAmount: 0 }, categories: CATEGORIES,
});
const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};
const sessions = new Map();
const sessionCookie = 'britdelivery_session';
function sessionIdFromRequest(req) {
  const cookies = String(req.headers.cookie || '').split(';').map((part) => part.trim());
  const value = cookies.find((part) => part.startsWith(`${sessionCookie}=`))?.slice(sessionCookie.length + 1);
  return value ? sessions.get(decodeURIComponent(value)) || null : null;
}
async function isAdminRequest(req) {
  const userId = sessionIdFromRequest(req);
  return userId != null && database.isAdminUser(userId);
}
function setSessionCookie(res, token) {
  res.setHeader('Set-Cookie', `${sessionCookie}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200`);
}
async function body(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  if (raw.length > 1_000_000) throw new Error('Request body too large');
  return raw ? JSON.parse(raw) : {};
}

await mkdir(config.serverDirectory, { recursive: true });
await database.initializeDatabase(freshState());

const server = createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', config.clientOrigin);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname === '/api/health' && req.method === 'GET') return json(res, 200, { ok: true, name: 'BritDelivery API', database: 'MySQL' });
    if (url.pathname === '/api/assistant/suggestions' && req.method === 'GET') {
      const language = url.searchParams.get('language') === 'ar' ? 'ar' : 'en';
      return json(res, 200, { suggestions: await database.readAssistantSuggestions(language) });
    }
    if (url.pathname === '/api/assistant/knowledge' && ['POST','PUT','DELETE'].includes(req.method)) {
      if (!await isAdminRequest(req)) return json(res, 403, { error: 'An authenticated administrator session is required.' });
      const knowledgeRoute = url.pathname.match(/^\/api\/assistant\/knowledge(?:\/(\d+))?$/);
      if (req.method === 'POST' && !knowledgeRoute[1]) {
        const entry = await body(req);
        const question = String(entry.question || '').trim();
        const answer = String(entry.answer || '').trim();
        if (!question || !answer) return json(res, 400, { error: 'Question and answer are required.' });
        return json(res, 201, await database.createAssistantKnowledge({ question, answer, keywords: String(entry.keywords || '').trim() }));
      }
      if (req.method === 'PUT' && knowledgeRoute[1]) {
        const entry = await body(req);
        const question = String(entry.question || '').trim();
        const answer = String(entry.answer || '').trim();
        if (!question || !answer) return json(res, 400, { error: 'Question and answer are required.' });
        const updated = await database.updateAssistantKnowledge(Number(knowledgeRoute[1]), { question, answer, keywords: String(entry.keywords || '').trim() });
        return updated ? json(res, 200, { ok: true }) : json(res, 404, { error: 'Assistant knowledge entry not found.' });
      }
      if (req.method === 'DELETE' && knowledgeRoute[1]) {
        const deleted = await database.deleteAssistantKnowledge(Number(knowledgeRoute[1]));
        return deleted ? json(res, 200, { ok: true }) : json(res, 404, { error: 'Assistant knowledge entry not found.' });
      }
      return json(res, 404, { error: 'Assistant knowledge route not found.' });
    }
    if (url.pathname === '/api/assistant/ask' && req.method === 'POST') {
      const { question = '', language = 'en' } = await body(req);
      const text = String(question).trim();
      if (!text || text.length > 1000) return json(res, 400, { error: 'Enter a question of up to 1000 characters.' });
      return json(res, 200, await database.answerAssistant(text, language === 'ar' ? 'ar' : 'en'));
    }
    if (url.pathname === '/api/tracking' && req.method === 'GET') {
      const customerId = Number(url.searchParams.get('customerId'));
      if (!Number.isSafeInteger(customerId) || customerId < 1) return json(res, 400, { error: 'A valid customerId is required.' });
      return json(res, 200, { orders: await database.readCustomerTracking(customerId) });
    }
    const locationRoute = url.pathname.match(/^\/api\/drivers\/(\d+)\/location$/);
    if (locationRoute && req.method === 'PUT') {
      const driverId = Number(locationRoute[1]);
      const coordinates = await body(req);
      const { lat, lng } = coordinates || {};
      if (!Number.isSafeInteger(driverId) || driverId < 1 || typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90 || typeof lng !== 'number' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        return json(res, 400, { error: 'Valid driver coordinates are required.' });
      }
      const updated = await database.updateDriverLocation(driverId, lat, lng);
      return updated ? json(res, 200, { ok: true }) : json(res, 404, { error: 'Driver not found.' });
    }
    if (url.pathname === '/api/state' && req.method === 'GET') return json(res, 200, await database.readState(freshState()));
    if (url.pathname === '/api/state' && req.method === 'PUT') {
      const incoming = await body(req);
      if (!incoming || !Array.isArray(incoming.users) || !Array.isArray(incoming.orders) || !Array.isArray(incoming.products)) {
        return json(res, 400, { error: 'State must include users, orders, and products arrays.' });
      }
      await database.saveState({ ...freshState(), ...incoming });
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/api/auth/login' && req.method === 'POST') {
      const { email = '', password = '' } = await body(req);
      const state = await database.readState(freshState());
      const user = state.users.find((u) => u.email.toLowerCase() === String(email).trim().toLowerCase() && u.password === password);
      if (!user) return json(res, 401, { error: 'Email or password is incorrect.' });
      const token = randomUUID();
      sessions.set(token, Number(user.id));
      setSessionCookie(res, token);
      return json(res, 200, { user: { ...user, password: undefined } });
    }
    if (url.pathname === '/api/auth/signup' && req.method === 'POST') {
      const { name = '', email = '', password = '', phone = '' } = await body(req);
      if (!String(name).trim() || !String(email).includes('@') || String(password).length < 6 || String(phone).trim().length < 7) return json(res, 400, { error: 'Enter a name, valid email, phone number, and password with at least 6 characters.' });
      const state = await database.readState(freshState());
      if (state.users.some((u) => u.email.toLowerCase() === String(email).trim().toLowerCase())) return json(res, 409, { error: 'Email is already registered.' });
      const user = { id: Date.now(), name: String(name).trim(), email: String(email).trim(), password: String(password), role: 'customer', phone: String(phone).trim() };
      state.users.push(user);
      await database.saveState(state);
      const token = randomUUID();
      sessions.set(token, Number(user.id));
      setSessionCookie(res, token);
      return json(res, 201, { user: { ...user, password: undefined } });
    }
    if (url.pathname === '/api/auth/session' && req.method === 'GET') {
      const userId = sessionIdFromRequest(req);
      if (userId == null) return json(res, 401, { error: 'Session expired.' });
      const state = await database.readState(freshState());
      const user = state.users.find((entry) => Number(entry.id) === Number(userId));
      if (!user) return json(res, 401, { error: 'Session expired.' });
      return json(res, 200, { user: { id: Number(user.id), role: user.role } });
    }
    if (url.pathname === '/api/auth/logout' && req.method === 'POST') {
      const token = String(req.headers.cookie || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${sessionCookie}=`))?.slice(sessionCookie.length + 1);
      if (token) sessions.delete(decodeURIComponent(token));
      res.setHeader('Set-Cookie', `${sessionCookie}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
      return json(res, 200, { ok: true });
    }
    // Serve the production client when client/dist exists; Vite proxies /api during development.
    if (req.method === 'GET' && !url.pathname.startsWith('/api/')) {
      const requested = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
      const file = path.resolve(config.clientDist, requested);
      if (file.startsWith(`${config.clientDist}${path.sep}`) || file === path.join(config.clientDist, 'index.html')) {
        try {
          const content = await readFile(file);
          const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
          res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
          return res.end(content);
        } catch { /* Vite or API-only mode when the client has not been built. */ }
      }
      try {
        const index = await readFile(path.join(config.clientDist, 'index.html'));
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(index);
      } catch { /* client has not been built */ }
    }
    return json(res, 404, { error: 'Not found.' });
  } catch (error) {
    console.error(error);
    return json(res, error instanceof SyntaxError ? 400 : 500, { error: error.message || 'Internal server error.' });
  }
});

server.listen(port, () => console.log(`BritDelivery server listening on http://localhost:${port} (MySQL: ${config.mysql.host}/${config.mysql.database})`));
