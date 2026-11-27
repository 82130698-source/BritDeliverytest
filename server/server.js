import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_USERS, INITIAL_DRIVERS, INITIAL_PRODUCTS, STORES, CUSTOMER_POS } from '../client/src/data.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.join(here, 'Data.json');
const clientDist = path.resolve(here, '../client/dist');
const port = Number(process.env.PORT || 4000);
const freshState = () => ({
  users: INITIAL_USERS, drivers: INITIAL_DRIVERS, products: INITIAL_PRODUCTS,
  orders: [], cart: [], sessionId: null, nextOrderId: 101, dispatchMode: 'auto',
  stores: STORES, customerPos: CUSTOMER_POS,
});

async function readState() {
  try {
    const data = JSON.parse(await readFile(dataFile, 'utf8'));
    return data && Array.isArray(data.users) && data.users.length > 0 ? { ...freshState(), ...data } : freshState();
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Could not read Data.json:', error);
    return freshState();
  }
}
async function saveState(state) {
  await writeFile(dataFile, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
}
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

const server = createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', process.env.CLIENT_ORIGIN || 'http://localhost:5173');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,POST,OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname === '/api/health' && req.method === 'GET') return json(res, 200, { ok: true, name: 'BritDelivery API' });
    if (url.pathname === '/api/state' && req.method === 'GET') return json(res, 200, await readState());
    if (url.pathname === '/api/state' && req.method === 'PUT') {
      const incoming = await body(req);
      if (!incoming || !Array.isArray(incoming.users) || !Array.isArray(incoming.orders) || !Array.isArray(incoming.products)) {
        return json(res, 400, { error: 'State must include users, orders, and products arrays.' });
      }
      const next = { ...freshState(), ...incoming };
      await saveState(next);
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/api/auth/login' && req.method === 'POST') {
      const { email = '', password = '' } = await body(req);
      const state = await readState();
      const user = state.users.find((u) => u.email.toLowerCase() === String(email).trim().toLowerCase() && u.password === password);
      return user ? json(res, 200, { user: { ...user, password: undefined } }) : json(res, 401, { error: 'Email or password is incorrect.' });
    }
    if (url.pathname === '/api/auth/signup' && req.method === 'POST') {
      const { name = '', email = '', password = '', phone = '' } = await body(req);
      if (!String(name).trim() || !String(email).includes('@') || String(password).length < 6 || String(phone).trim().length < 7) return json(res, 400, { error: 'Enter a name, valid email, phone number, and password with at least 6 characters.' });
      const state = await readState();
      if (state.users.some((u) => u.email.toLowerCase() === String(email).trim().toLowerCase())) return json(res, 409, { error: 'Email is already registered.' });
      const user = { id: Date.now(), name: String(name).trim(), email: String(email).trim(), password: String(password), role: 'customer', phone: String(phone).trim() };
      state.users.push(user);
      await saveState(state);
      return json(res, 201, { user: { ...user, password: undefined } });
    }
    // Serve the production client when client/dist exists; Vite proxies /api during development.
    if (req.method === 'GET' && !url.pathname.startsWith('/api/')) {
      const requested = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
      const file = path.resolve(clientDist, requested);
      if (file.startsWith(`${clientDist}${path.sep}`) || file === path.join(clientDist, 'index.html')) {
        try {
          const content = await readFile(file);
          const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
          res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
          return res.end(content);
        } catch { /* Vite or API-only mode when the client has not been built. */ }
      }
      try {
        const index = await readFile(path.join(clientDist, 'index.html'));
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

await mkdir(here, { recursive: true });
let stored = null;
try { stored = JSON.parse(await readFile(dataFile, 'utf8')); } catch { /* initialize below */ }
if (!Array.isArray(stored?.users) || stored.users.length === 0) await saveState(freshState());
server.listen(port, () => console.log(`BritDelivery server listening on http://localhost:${port}`));


