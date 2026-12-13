import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { CATEGORIES, INITIAL_ASSISTANT_KNOWLEDGE, INITIAL_USERS, INITIAL_DRIVERS, INITIAL_PRODUCTS, STORES } from './data';
import { CUSTOMER_POS } from './data';
import { dict } from './i18n';
import { isInStock, rankDrivers, storeById } from './utils';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const KEY = 'britdelivery_state_v1';
const SESSION_KEY = 'britdelivery_session_v1';
const freshState = () => ({
  users: INITIAL_USERS,
  drivers: INITIAL_DRIVERS,
  stores: STORES,
  products: INITIAL_PRODUCTS,
  assistantKnowledge: INITIAL_ASSISTANT_KNOWLEDGE,
  orders: [],
  cart: [],
  nextOrderId: 101,
  dispatchMode: 'auto',
  settings: { deliveryFeePerStore: 2, driverPayoutPerOrder: 2, minimumOrderAmount: 0 },
});

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved) return freshState();
    // Login state belongs to this tab. Older app versions saved it in shared state.
    const { sessionId: _sharedSessionId, ...sharedState } = saved;
    return { ...freshState(), ...sharedState };
  } catch {
    return freshState();
  }
}

function loadSessionId() {
  try {
    const value = sessionStorage.getItem(SESSION_KEY);
    return value == null ? null : JSON.parse(value);
  } catch {
    return null;
  }
}

// Try to give a waiting order to the best available driver.
function dispatchOne(state, orderId) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order || order.status !== 'waiting' || state.dispatchMode !== 'auto') return state;
  const store = storeById(order.storeId, state.stores || STORES);
  const ranked = rankDrivers(state.drivers, store);
  if (!ranked.length) return state;
  const best = ranked[0];
  const etaMin = Math.round(10 + best.km * 4 + 8);
  return {
    ...state,
    drivers: state.drivers.map((d) => (d.id === best.driver.id ? { ...d, status: 'busy' } : d)),
    orders: state.orders.map((o) =>
      o.id === orderId ? { ...o, driverId: best.driver.id, status: 'on_the_way', etaMin } : o
    ),
  };
}

function dispatchWaiting(state) {
  if (state.dispatchMode !== 'auto') return state;
  return state.orders.filter((order) => order.status === 'waiting')
    .reduce((next, order) => dispatchOne(next, order.id), state);
}

export function AppProvider({ children }) {
  const [state, setState] = useState(load);
  const [sessionId, setSessionId] = useState(loadSessionId);
  const [serverReady, setServerReady] = useState(false);
  const skipNextSyncRef = useRef(false);
  const [lang, setLang] = useState(() => localStorage.getItem('brit_lang') || 'en');
  const [theme, setTheme] = useState(() => localStorage.getItem('brit_theme') || 'light');

  useEffect(() => {
    let active = true;
    fetch('/api/state').then((r) => { if (!r.ok) throw new Error('Server unavailable'); return r.json(); })
      .then((remote) => {
        if (!active || !remote || !Array.isArray(remote.users)) return;
        const withPhones = (items, seeds) => items.map((item) => {
          const seed = seeds.find((entry) => entry.id === item.id);
          return { ...seed, ...item, phone: item.phone ?? seed?.phone ?? '' };
        });
        const { sessionId: _sharedSessionId, ...sharedState } = remote;
        setState((s) => ({ ...s, ...sharedState,
          users: withPhones(remote.users, INITIAL_USERS),
          drivers: withPhones(remote.drivers || INITIAL_DRIVERS, INITIAL_DRIVERS),
          stores: withPhones(remote.stores || STORES, STORES),
        }));
      })
      .catch(() => {})
      .finally(() => { if (active) setServerReady(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/session', { cache: 'no-store' }).then((response) => {
      if (!response.ok) throw new Error('Session expired');
      return response.json();
    }).then(({ user: remoteUser }) => {
      if (!active) return;
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(remoteUser.id));
      setSessionId(remoteUser.id);
    }).catch(() => {
      if (!active) return;
      sessionStorage.removeItem(SESSION_KEY);
      setSessionId(null);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    if (!serverReady) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      // Keep the API's legacy cart-owner hint scoped to this tab's active session.
      fetch('/api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...state, sessionId }) }).catch(() => {});
    }, 150);
    return () => clearTimeout(timer);
  }, [state, serverReady]);
  useEffect(() => {
    localStorage.setItem('brit_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
  useEffect(() => {
    localStorage.setItem('brit_theme', theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const t = (k) => dict[lang]?.[k] ?? dict.en[k] ?? k;
  const user = state.users.find((u) => u.id === sessionId) || null;

  const api = {
    state, lang, theme, t, user,
    async refreshUsers() {
      try {
        const response = await fetch('/api/state', { cache: 'no-store' });
        if (!response.ok) return false;
        const remote = await response.json();
        const remoteUsers = remote?.users;
        if (!Array.isArray(remoteUsers)) return false;
        const users = remoteUsers.map((item) => {
          const seed = INITIAL_USERS.find((entry) => entry.id === item.id);
          return { ...seed, ...item, phone: item.phone ?? seed?.phone ?? '' };
        });
        setState((current) => ({ ...current, users }));
        return true;
      } catch {
        return false;
      }
    },
    async refreshTracking(customerId) {
      try {
        const response = await fetch(`/api/tracking?customerId=${encodeURIComponent(customerId)}`, { cache: 'no-store' });
        if (!response.ok) return false;
        const result = await response.json();
        if (!Array.isArray(result?.orders)) return false;
        const orderUpdates = new Map(result.orders.map((order) => [String(order.id), order]));
        const driverUpdates = new Map(result.orders.filter((order) => order.driver).map((order) => [String(order.driver.id), order.driver]));
        setState((current) => {
          let changed = false;
          const orders = current.orders.map((order) => {
            const remote = orderUpdates.get(String(order.id));
            if (!remote) return order;
            const updated = { ...order, driverId: remote.driverId, status: remote.status, etaMin: remote.etaMin };
            if (remote.deliveredAt != null) updated.deliveredAt = remote.deliveredAt;
            if (remote.driverPayout != null) updated.driverPayout = remote.driverPayout;
            if (order.driverId !== updated.driverId || order.status !== updated.status || order.etaMin !== updated.etaMin || order.deliveredAt !== updated.deliveredAt || order.driverPayout !== updated.driverPayout) changed = true;
            return changed ? updated : order;
          });
          const drivers = current.drivers.map((driver) => {
            const remote = driverUpdates.get(String(driver.id));
            if (!remote) return driver;
            const updated = { ...driver, status: remote.status, lat: remote.lat, lng: remote.lng, locationUpdatedAt: remote.locationUpdatedAt };
            if (driver.status !== updated.status || driver.lat !== updated.lat || driver.lng !== updated.lng || driver.locationUpdatedAt !== updated.locationUpdatedAt) changed = true;
            return updated;
          });
          if (!changed) return current;
          skipNextSyncRef.current = true;
          return { ...current, orders, drivers };
        });
        return true;
      } catch {
        return false;
      }
    },
    toggleLang: () => setLang((l) => (l === 'en' ? 'ar' : 'en')),
    toggleTheme: () => setTheme((x) => (x === 'light' ? 'dark' : 'light')),

    // ---- auth ----
    async login(email, password) {
      try {
        const response = await fetch('/api/auth/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        if (!response.ok) return null;
        const { user: remoteUser } = await response.json();
        const u = state.users.find((entry) => Number(entry.id) === Number(remoteUser.id)) || remoteUser;
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(u.id));
        setSessionId(u.id);
        return u;
      } catch { return null; }
    },
    async signup(name, email, password, phone) {
      try {
        const response = await fetch('/api/auth/signup', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password, phone }),
        });
        if (response.status === 409) return 'used';
        if (!response.ok) return 'invalid';
        const { user: remoteUser } = await response.json();
        const u = { ...remoteUser, password };
        setState((s) => ({ ...s, users: [...s.users, u] }));
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(u.id));
        setSessionId(u.id);
        return u;
      } catch { return 'invalid'; }
    },
    updatePhone(collection, id, phone) {
      if (!['users', 'drivers', 'stores'].includes(collection)) return;
      setState((s) => ({ ...s, [collection]: s[collection].map((item) => item.id === id ? { ...item, phone } : item) }));
    },
    addUser({ name, email, password, phone = '', role = 'customer' }) {
      if (user?.role !== 'admin') return 'forbidden';
      const cleanName = String(name || '').trim();
      const cleanEmail = String(email || '').trim();
      const cleanPassword = String(password || '');
      if (!cleanName || !cleanEmail.includes('@') || cleanPassword.length < 6 || !['customer', 'driver', 'admin'].includes(role)) return 'invalid';
      if (state.users.some((u) => u.email.toLowerCase() === cleanEmail.toLowerCase())) return 'used';

      const nextUserId = Math.max(0, ...state.users.map((u) => Number(u.id) || 0)) + 1;
      const nextDriverId = Math.max(0, ...state.drivers.map((d) => Number(d.id) || 0)) + 1;
      const driver = role === 'driver'
        ? { id: nextDriverId, name: cleanName, status: 'available', lat: CUSTOMER_POS.lat, lng: CUSTOMER_POS.lng, rating: 5, phone: String(phone).trim() }
        : null;
      const newUser = {
        id: nextUserId, name: cleanName, email: cleanEmail, password: cleanPassword,
        role, phone: String(phone).trim(), ...(driver ? { driverId: driver.id } : {}),
      };
      setState((s) => ({ ...s, users: [...s.users, newUser], drivers: driver ? [...s.drivers, driver] : s.drivers }));
      return 'ok';
    },
    logout: () => {
      fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
      sessionStorage.removeItem(SESSION_KEY);
      setSessionId(null);
    },

    // ---- cart ----
    addToCart(productId, storeId, qty = 1) {
      const selectedProduct = state.products.find((product) => product.id === productId);
      const selectedOffer = selectedProduct?.offers?.find((offer) => offer.storeId === storeId);
      if (!isInStock(selectedOffer) || !Number.isFinite(Number(qty)) || Number(qty) < 1) return false;
      setState((s) => {
        const product = s.products.find((item) => item.id === productId);
        const offer = product?.offers?.find((item) => item.storeId === storeId);
        if (!isInStock(offer)) return s;
        const found = s.cart.find((c) => c.productId === productId && c.storeId === storeId);
        const cart = found
          ? s.cart.map((c) => (c === found ? { ...c, qty: c.qty + qty } : c))
          : [...s.cart, { productId, storeId, qty }];
        return { ...s, cart };
      });
      return true;
    },
    setQty(productId, storeId, qty) {
      setState((s) => {
        const product = s.products.find((item) => item.id === productId);
        const offer = product?.offers?.find((item) => item.storeId === storeId);
        if (qty > 0 && !isInStock(offer)) return s;
        return {
          ...s,
          cart: s.cart
            .map((c) => (c.productId === productId && c.storeId === storeId ? { ...c, qty } : c))
            .filter((c) => c.qty > 0),
        };
      });
    },

    // ---- orders ----
    placeOrder() {
      if (!user || !state.cart.length) return null;
      const hasUnavailableItem = state.cart.some((item) => {
        const product = state.products.find((entry) => entry.id === item.productId);
        return !product?.offers?.some((offer) => offer.storeId === item.storeId && isInStock(offer));
      });
      if (hasUnavailableItem) return 'outOfStock';
      const items = state.cart.map((c) => {
        const p = state.products.find((x) => x.id === c.productId);
        const offer = p.offers.find((x) => x.storeId === c.storeId);
        return { productId: p.id, name: p.name, storeId: c.storeId, qty: c.qty, price: offer.price };
      });
      const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
      if (subtotal < (state.settings?.minimumOrderAmount ?? 0)) return 'belowMinimum';
      const storeIds = [...new Set(items.map((item) => item.storeId))];
      const fee = storeIds.reduce((sum, storeId) => {
        const store = storeById(storeId, state.stores || STORES);
        return sum + (store?.fee ?? state.settings?.deliveryFeePerStore ?? 2);
      }, 0);
      const id = state.nextOrderId;
      const order = {
        id, customerId: user.id, driverId: null, status: 'waiting', items, subtotal, fee,
        total: subtotal + fee, createdAt: Date.now(), etaMin: null, storeId: items[0].storeId,
      };
      setState((s) => dispatchOne({ ...s, orders: [order, ...s.orders], cart: [], nextOrderId: id + 1 }, id));
      return id;
    },
    dispatchOrder: (orderId) => setState((s) => dispatchOne(s, orderId)),
    setDispatchMode(mode) {
      if (!['auto', 'manual'].includes(mode)) return;
      setState((s) => dispatchWaiting({ ...s, dispatchMode: mode }));
    },
    assignDriver(orderId, driverId) {
      setState((s) => {
        const order = s.orders.find((o) => o.id === orderId);
        if (!order || order.status !== 'waiting') return s;
        const selected = rankDrivers(s.drivers, storeById(order.storeId, s.stores || STORES)).find((r) => r.driver.id === driverId);
        if (!selected) return s;
        const km = selected.km;
        return {
          ...s,
          drivers: s.drivers.map((d) => (d.id === driverId ? { ...d, status: 'busy' } : d)),
          orders: s.orders.map((o) =>
            o.id === orderId ? { ...o, driverId, status: 'on_the_way', etaMin: Math.round(18 + km * 4) } : o
          ),
        };
      });
    },
    markDelivered(orderId) {
      setState((s) => {
        const order = s.orders.find((o) => o.id === orderId);
        if (!order) return s;
        let next = {
          ...s,
          orders: s.orders.map((o) => (o.id === orderId ? {
            ...o, status: 'delivered', etaMin: 0, deliveredAt: Date.now(),
            driverPayout: s.settings?.driverPayoutPerOrder ?? 2,
          } : o)),
          drivers: s.drivers.map((d) => (d.id === order.driverId ? { ...d, status: 'available' } : d)),
        };
        // A freed driver can take a waiting order in auto mode.
        return dispatchWaiting(next);
      });
    },

    // ---- drivers ----
    setDriverStatus: (driverId, status) =>
      setState((s) => dispatchWaiting({ ...s, drivers: s.drivers.map((d) => (d.id === driverId ? { ...d, status } : d)) })),
    async updateDriverLocation(driverId, lat, lng) {
      const latitude = Number(lat);
      const longitude = Number(lng);
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) return false;
      const locationUpdatedAt = Date.now();
      skipNextSyncRef.current = true;
      setState((s) => ({
        ...s,
        drivers: s.drivers.map((d) => d.id === driverId ? { ...d, lat: latitude, lng: longitude, locationUpdatedAt } : d),
      }));
      try {
        const response = await fetch(`/api/drivers/${encodeURIComponent(driverId)}/location`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat: latitude, lng: longitude }),
        });
        return response.ok;
      } catch {
        return false;
      }
    },

    // ---- admin ----
    toggleStock: (productId, storeId) => {
      if (user?.role !== 'admin') return;
      setState((s) => ({
        ...s,
        products: s.products.map((p) =>
          p.id === productId
            ? { ...p, offers: p.offers.map((o) => (o.storeId === storeId ? { ...o, inStock: !o.inStock } : o)) }
            : p
        ),
      }));
    },
    addStore(storeInput) {
      if (user?.role !== 'admin') return 'forbidden';
      const name = String(storeInput.name || '').trim();
      const type = String(storeInput.type || '');
      const fee = Number(storeInput.fee);
      const lat = Number(storeInput.lat);
      const lng = Number(storeInput.lng);
      if (!name || !['supermarket', 'restaurant', 'bakery', 'electronics', 'clothing', 'fruit'].includes(type) || !Number.isFinite(fee) || fee < 0 || !Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) return 'invalid';
      const nextId = Math.max(0, ...state.stores.map((store) => Number(store.id) || 0)) + 1;
      const colors = ['#0F5C41', '#2E6F8E', '#9B2D3F', '#7A5C1E', '#6B4E9B'];
      const store = {
        id: nextId, name, type, phone: String(storeInput.phone || '').trim(), rating: 5,
        time: String(storeInput.time || '').trim() || '20-30 min', fee, lat, lng,
        color: colors[(nextId - 1) % colors.length],
      };
      setState((s) => ({ ...s, stores: [...s.stores, store] }));
      return nextId;
    },
    addStoreProduct(storeId, productInput) {
      if (user?.role !== 'admin') return 'forbidden';
      const name = String(productInput.name || '').trim();
      const category = String(productInput.category || '');
      const price = Number(productInput.price);
      if (!state.stores.some((store) => store.id === Number(storeId)) || !name || !CATEGORIES.some((item) => item.id === category) || !Number.isFinite(price) || price < 0) return 'invalid';
      const existing = state.products.find((product) => product.name.trim().toLowerCase() === name.toLowerCase() && product.category === category);
      if (existing?.offers.some((offer) => offer.storeId === Number(storeId))) return 'exists';
      const categoryIcon = CATEGORIES.find((item) => item.id === category)?.icon || '📦';
      if (existing) {
        setState((s) => ({
          ...s,
          products: s.products.map((product) => product.id === existing.id
            ? { ...product, offers: [...product.offers, { storeId: Number(storeId), price, inStock: true }] }
            : product),
        }));
      } else {
        const nextId = Math.max(0, ...state.products.map((product) => Number(product.id) || 0)) + 1;
        setState((s) => ({
          ...s,
          products: [...s.products, { id: nextId, name, category, emoji: categoryIcon, offers: [{ storeId: Number(storeId), price, inStock: true }] }],
        }));
      }
      return 'ok';
    },
    updateStoreProductPrice(productId, storeId, rawPrice) {
      if (user?.role !== 'admin') return false;
      const price = Number(rawPrice);
      if (!Number.isFinite(price) || price < 0 || price > 100000) return false;
      setState((s) => ({
        ...s,
        products: s.products.map((product) => product.id === productId
          ? { ...product, offers: product.offers.map((offer) => offer.storeId === storeId ? { ...offer, price } : offer) }
          : product),
      }));
      return true;
    },
    removeStoreProduct(productId, storeId) {
      if (user?.role !== 'admin') return false;
      setState((s) => ({
        ...s,
        products: s.products
          .map((product) => product.id === productId ? { ...product, offers: product.offers.filter((offer) => offer.storeId !== storeId) } : product)
          .filter((product) => product.offers.length > 0),
        cart: s.cart.filter((item) => !(item.productId === productId && item.storeId === storeId)),
      }));
      return true;
    },
    async addAssistantReply(input) {
      if (user?.role !== 'admin') return 'forbidden';
      const question = String(input.question || '').trim();
      const answer = String(input.answer || '').trim();
      const keywords = String(input.keywords || '').trim();
      if (!question || !answer) return 'invalid';
      try {
        const response = await fetch('/api/assistant/knowledge', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question, answer, keywords }),
        });
        if (!response.ok) return 'invalid';
        const entry = await response.json();
        setState((s) => ({ ...s, assistantKnowledge: [...(s.assistantKnowledge || []), entry] }));
        return entry.id;
      } catch { return 'invalid'; }
    },
    async updateAssistantReply(id, input) {
      if (user?.role !== 'admin') return false;
      const entry = { question: String(input.question || '').trim(), answer: String(input.answer || '').trim(), keywords: String(input.keywords || '').trim() };
      if (!entry.question || !entry.answer || !(state.assistantKnowledge || []).some((item) => Number(item.id) === Number(id))) return false;
      try {
        const response = await fetch(`/api/assistant/knowledge/${id}`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entry),
        });
        if (!response.ok) return false;
        setState((s) => ({ ...s, assistantKnowledge: (s.assistantKnowledge || []).map((item) => Number(item.id) === Number(id) ? { ...item, ...entry } : item) }));
        return true;
      } catch { return false; }
    },
    async deleteAssistantReply(id) {
      if (user?.role !== 'admin') return false;
      try {
        const response = await fetch(`/api/assistant/knowledge/${id}`, { method: 'DELETE' });
        if (!response.ok) return false;
        setState((s) => ({ ...s, assistantKnowledge: (s.assistantKnowledge || []).filter((item) => Number(item.id) !== Number(id)) }));
        return true;
      } catch { return false; }
    },
    updateAdminSettings(patch) {
      if (user?.role !== 'admin') return false;
      const allowed = ['deliveryFeePerStore', 'driverPayoutPerOrder', 'minimumOrderAmount'];
      const updates = {};
      for (const key of allowed) {
        if (!(key in patch)) continue;
        const value = Number(patch[key]);
        if (!Number.isFinite(value) || value < 0 || value > 100000) return false;
        updates[key] = value;
      }
      setState((s) => ({ ...s, settings: { ...freshState().settings, ...s.settings, ...updates } }));
      return true;
    },
    customerPos: CUSTOMER_POS,
    stores: state.stores || STORES,
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}




