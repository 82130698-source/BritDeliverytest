import { createContext, useContext, useEffect, useState } from 'react';
import { INITIAL_USERS, INITIAL_DRIVERS, INITIAL_PRODUCTS, STORES } from './data';
import { CUSTOMER_POS } from './data';
import { dict } from './i18n';
import { rankDrivers, storeById } from './utils';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const KEY = 'britdelivery_state_v1';
const freshState = () => ({
  users: INITIAL_USERS,
  drivers: INITIAL_DRIVERS,
  products: INITIAL_PRODUCTS,
  orders: [],
  cart: [],
  sessionId: null,
  nextOrderId: 101,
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
  if (!order || order.status !== 'waiting') return state;
  const store = storeById(order.storeId);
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

export function AppProvider({ children }) {
  const [state, setState] = useState(load);
  const [lang, setLang] = useState(() => localStorage.getItem('brit_lang') || 'en');
  const [theme, setTheme] = useState(() => localStorage.getItem('brit_theme') || 'light');

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);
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
    signup(name, email, password) {
      if (state.users.some((x) => x.email.toLowerCase() === email.trim().toLowerCase())) return 'used';
      const u = { id: Date.now(), name: name.trim(), email: email.trim(), password, role: 'customer' };
      setState((s) => ({ ...s, users: [...s.users, u], sessionId: u.id }));
      return u;
    },
    logout: () => setState((s) => ({ ...s, sessionId: null })),

    // ---- cart ----
    addToCart(productId, storeId, qty = 1) {
      setState((s) => {
        const found = s.cart.find((c) => c.productId === productId && c.storeId === storeId);
        const cart = found
          ? s.cart.map((c) => (c === found ? { ...c, qty: c.qty + qty } : c))
          : [...s.cart, { productId, storeId, qty }];
        return { ...s, cart };
      });
    },
    setQty(productId, storeId, qty) {
      setState((s) => ({
        ...s,
        cart: s.cart
          .map((c) => (c.productId === productId && c.storeId === storeId ? { ...c, qty } : c))
          .filter((c) => c.qty > 0),
      }));
    },

    // ---- orders ----
    placeOrder() {
      if (!user || !state.cart.length) return null;
      const items = state.cart.map((c) => {
        const p = state.products.find((x) => x.id === c.productId);
        const offer = p.offers.find((x) => x.storeId === c.storeId);
        return { productId: p.id, name: p.name, storeId: c.storeId, qty: c.qty, price: offer.price };
      });
      const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
      const fee = new Set(items.map((i) => i.storeId)).size * 2;
      const id = state.nextOrderId;
      const order = {
        id, customerId: user.id, driverId: null, status: 'waiting', items, subtotal, fee,
        total: subtotal + fee, createdAt: Date.now(), etaMin: null, storeId: items[0].storeId,
      };
      setState((s) => dispatchOne({ ...s, orders: [order, ...s.orders], cart: [], nextOrderId: id + 1 }, id));
      return id;
    },
    dispatchOrder: (orderId) => setState((s) => dispatchOne(s, orderId)),
    assignDriver(orderId, driverId) {
      setState((s) => {
        const order = s.orders.find((o) => o.id === orderId);
        if (!order || order.status !== 'waiting') return s;
        const km = rankDrivers(s.drivers, storeById(order.storeId)).find((r) => r.driver.id === driverId)?.km ?? 3;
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
          orders: s.orders.map((o) => (o.id === orderId ? { ...o, status: 'delivered', etaMin: 0 } : o)),
          drivers: s.drivers.map((d) => (d.id === order.driverId ? { ...d, status: 'available' } : d)),
        };
        // a freed driver can take a waiting order
        const waiting = next.orders.filter((o) => o.status === 'waiting').slice(-1)[0];
        if (waiting) next = dispatchOne(next, waiting.id);
        return next;
      });
    },

    // ---- drivers ----
    setDriverStatus: (driverId, status) =>
      setState((s) => ({ ...s, drivers: s.drivers.map((d) => (d.id === driverId ? { ...d, status } : d)) })),
    moveDriver: (driverId) =>
      setState((s) => ({
        ...s,
        drivers: s.drivers.map((d) =>
          d.id === driverId
            ? { ...d, lat: d.lat + (Math.random() - 0.5) * 0.006, lng: d.lng + (Math.random() - 0.5) * 0.006 }
            : d
        ),
      })),

    // ---- admin ----
    toggleStock: (productId, storeId) =>
      setState((s) => ({
        ...s,
        products: s.products.map((p) =>
          p.id === productId
            ? { ...p, offers: p.offers.map((o) => (o.storeId === storeId ? { ...o, inStock: !o.inStock } : o)) }
            : p
        ),
      })),
    resetDemo() {
      localStorage.removeItem(KEY);
      setState(freshState());
    },
    customerPos: CUSTOMER_POS,
    stores: STORES,
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
