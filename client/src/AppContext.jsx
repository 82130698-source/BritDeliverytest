import { createContext, useContext, useEffect, useState } from 'react';
import { CATEGORIES, INITIAL_ASSISTANT_KNOWLEDGE, INITIAL_USERS, INITIAL_DRIVERS, INITIAL_PRODUCTS, STORES } from './data';
import { CUSTOMER_POS } from './data';
import { dict } from './i18n';
import { isInStock, rankDrivers, storeById } from './utils';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const KEY = 'britdelivery_state_v1';
const freshState = () => ({
  users: INITIAL_USERS,
  drivers: INITIAL_DRIVERS,
  stores: STORES,
  products: INITIAL_PRODUCTS,
  assistantKnowledge: INITIAL_ASSISTANT_KNOWLEDGE,
  orders: [],
  cart: [],
  sessionId: null,
  nextOrderId: 101,
  dispatchMode: 'auto',
  settings: { deliveryFeePerStore: 2, driverPayoutPerOrder: 2, minimumOrderAmount: 0 },
});

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved ? { ...freshState(), ...saved } : freshState();
  } catch {
    return freshState();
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
  const [serverReady, setServerReady] = useState(false);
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
        setState((s) => ({ ...s, ...remote,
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
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    if (!serverReady) return;
    const timer = setTimeout(() => {
      fetch('/api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(state) }).catch(() => {});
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
  const user = state.users.find((u) => u.id === state.sessionId) || null;

  const api = {
    state, lang, theme, t, user,
    toggleLang: () => setLang((l) => (l === 'en' ? 'ar' : 'en')),
    toggleTheme: () => setTheme((x) => (x === 'light' ? 'dark' : 'light')),

    // ---- auth ----
    login(email, password) {
      const u = state.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password);
      if (!u) return null;
      setState((s) => ({ ...s, sessionId: u.id }));
      return u;
    },
    signup(name, email, password, phone) {
      if (state.users.some((x) => x.email.toLowerCase() === email.trim().toLowerCase())) return 'used';
      const u = { id: Date.now(), name: name.trim(), email: email.trim(), password, role: 'customer', phone: phone.trim() };
      setState((s) => ({ ...s, users: [...s.users, u], sessionId: u.id }));
      return u;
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
    deleteUser(userId) {
      if (user?.role !== 'admin') return 'forbidden';
      const target = state.users.find((u) => u.id === userId);
      if (!target) return 'missing';
      if (target.id === user.id) return 'self';
      if (target.role === 'admin' && state.users.filter((u) => u.role === 'admin').length <= 1) return 'lastAdmin';
      if (target.driverId && state.orders.some((o) => o.driverId === target.driverId && o.status === 'on_the_way')) return 'active';

      setState((s) => ({
        ...s,
        users: s.users.filter((u) => u.id !== userId),
        drivers: target.driverId ? s.drivers.filter((d) => d.id !== target.driverId) : s.drivers,
        orders: target.role === 'customer' ? s.orders.filter((o) => o.customerId !== userId) : s.orders,
        sessionId: s.sessionId === userId ? null : s.sessionId,
      }));
      return 'ok';
    },
    logout: () => setState((s) => ({ ...s, sessionId: null })),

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
    updateDriverLocation(driverId, lat, lng) {
      const latitude = Number(lat);
      const longitude = Number(lng);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
      setState((s) => ({
        ...s,
        drivers: s.drivers.map((d) => d.id === driverId ? { ...d, lat: latitude, lng: longitude, locationUpdatedAt: Date.now() } : d),
      }));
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
    addAssistantReply(input) {
      if (user?.role !== 'admin') return 'forbidden';
      const question = String(input.question || '').trim();
      const answer = String(input.answer || '').trim();
      const keywords = String(input.keywords || '').trim();
      if (!question || !answer) return 'invalid';
      const id = Math.max(0, ...(state.assistantKnowledge || []).map((entry) => Number(entry.id) || 0)) + 1;
      setState((s) => ({ ...s, assistantKnowledge: [...(s.assistantKnowledge || []), { id, question, answer, keywords }] }));
      return id;
    },
    updateAssistantReply(id, input) {
      if (user?.role !== 'admin') return false;
      const question = String(input.question || '').trim();
      const answer = String(input.answer || '').trim();
      const keywords = String(input.keywords || '').trim();
      if (!question || !answer || !(state.assistantKnowledge || []).some((entry) => entry.id === id)) return false;
      setState((s) => ({ ...s, assistantKnowledge: (s.assistantKnowledge || []).map((entry) => entry.id === id ? { ...entry, question, answer, keywords } : entry) }));
      return true;
    },
    deleteAssistantReply(id) {
      if (user?.role !== 'admin') return false;
      setState((s) => ({ ...s, assistantKnowledge: (s.assistantKnowledge || []).filter((entry) => entry.id !== id) }));
      return true;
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




