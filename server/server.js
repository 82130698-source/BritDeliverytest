import { createServer } from 'node:http';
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
  res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,POST,OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname === '/api/health' && req.method === 'GET') return json(res, 200, { ok: true, name: 'BritDelivery API', database: 'MySQL' });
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
      return user ? json(res, 200, { user: { ...user, password: undefined } }) : json(res, 401, { error: 'Email or password is incorrect.' });
    }
    if (url.pathname === '/api/auth/signup' && req.method === 'POST') {
      const { name = '', email = '', password = '', phone = '' } = await body(req);
      if (!String(name).trim() || !String(email).includes('@') || String(password).length < 6 || String(phone).trim().length < 7) return json(res, 400, { error: 'Enter a name, valid email, phone number, and password with at least 6 characters.' });
      const state = await database.readState(freshState());
      if (state.users.some((u) => u.email.toLowerCase() === String(email).trim().toLowerCase())) return json(res, 409, { error: 'Email is already registered.' });
      const user = { id: Date.now(), name: String(name).trim(), email: String(email).trim(), password: String(password), role: 'customer', phone: String(phone).trim() };
      state.users.push(user);
      await database.saveState(state);
      return json(res, 201, { user: { ...user, password: undefined } });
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
