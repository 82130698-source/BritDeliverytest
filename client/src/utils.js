import { STORES } from './data';

export const money = (n) => `$${Number(n).toFixed(2)}`;
export const storeById = (id, stores = STORES) => stores.find((s) => s.id === id);
export const isInStock = (offer) => offer?.inStock === true || offer?.inStock === 1 || offer?.inStock === '1' || offer?.inStock === 'true';

// distance in km between two points (haversine)
export function distanceKm(a, b) {
  const R = 6371;
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// cheapest offer that is in stock (or null)
export function bestOffer(product) {
  const ok = product.offers.filter(isInStock);
  if (!ok.length) return null;
  return ok.reduce((m, x) => (x.price < m.price ? x : m));
}

// Smart dispatch: nearest + best rated available driver comes first
export function rankDrivers(drivers, point) {
  return drivers
    .filter((d) => d.status === 'available')
    .map((d) => {
      const km = distanceKm(d, point);
      return { driver: d, km, score: km - d.rating * 0.4 };
    })
    .sort((a, b) => a.score - b.score);
}

// Simple rule-based shopping assistant (no external AI service).
export function askAssistant(text, products) {
  const q = text.toLowerCase();
  const m = q.match(/(\d+(?:\.\d+)?)/);
  const budget = m ? parseFloat(m[1]) : null;

  const matched = products.filter((p) => {
    if (q.includes(p.category.toLowerCase())) return true;
    return p.name
      .toLowerCase()
      .split(' ')
      .some((w) => w.length >= 4 && q.includes(w));
  });

  let items = [];
  const alternatives = [];
  matched.forEach((p) => {
    const offer = bestOffer(p);
    if (offer) {
      items.push({ product: p, offer, qty: 1 });
    } else if (p.altId) {
      const alt = products.find((x) => x.id === p.altId);
      const altOffer = alt && bestOffer(alt);
      if (altOffer && !items.some((i) => i.product.id === alt.id)) {
        items.push({ product: alt, offer: altOffer, qty: 1 });
        alternatives.push({ from: p, to: alt });
      }
    }
  });

  // the same product can be matched twice (itself and as an alternative)
  items = items.filter((it, idx, arr) => arr.findIndex((x) => x.product.id === it.product.id) === idx);

  // drop the most expensive items until the total fits the budget
  const dropped = [];
  const total = () => items.reduce((s, i) => s + i.offer.price * i.qty, 0);
  if (budget !== null) {
    while (items.length && total() > budget) {
      items.sort((a, b) => b.offer.price - a.offer.price);
      dropped.push(items.shift());
    }
  }
  const usedAlternatives = alternatives.filter((a) => items.some((i) => i.product.id === a.to.id));
  return { items, alternatives: usedAlternatives, dropped, budget, total: total(), found: matched.length > 0 };
}

const normalizeAssistantText = (value) => String(value || '')
  .toLocaleLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();

// Local FAQ matching: only return owner-authored knowledge above a conservative score.
export function matchAssistantKnowledge(question, knowledge = []) {
  const normalized = normalizeAssistantText(question);
  const words = new Set(normalized.split(' ').filter((word) => word.length > 1));
  let match = null;
  let bestScore = 0;

  for (const entry of knowledge) {
    const candidates = [entry.question, ...(entry.keywords || '').split(',')]
      .map(normalizeAssistantText).filter(Boolean);
    let score = 0;
    for (const candidate of candidates) {
      if (normalized === candidate) score = Math.max(score, 1);
      else if (candidate.length > 4 && normalized.includes(candidate)) score = Math.max(score, 0.9);
      else {
        const terms = candidate.split(' ').filter((word) => word.length > 1);
        if (terms.length) {
          const overlap = terms.filter((word) => words.has(word)).length / terms.length;
          score = Math.max(score, overlap * Math.min(1, terms.length / 2));
        }
      }
    }
    if (score > bestScore) { bestScore = score; match = entry; }
  }
  return bestScore >= 0.6 ? match : null;
}

// Answer common questions from the current local app state, never an external AI service.
export function answerAssistantQuestion(question, state, t) {
  const q = normalizeAssistantText(question);
  const productIntent = /price|cost|how much|product|available|stock|cheapest|سعر|بكم|منتج|متوفر|متوفرة|كم/.test(q);
  if (productIntent) {
    const product = (state.products || []).find((item) => q.includes(normalizeAssistantText(item.name)));
    if (product) {
      const offers = (product.offers || []).filter(isInStock).map((offer) => ({
        store: storeById(offer.storeId, state.stores || STORES), price: Number(offer.price),
      })).filter((offer) => offer.store).sort((a, b) => a.price - b.price);
      if (!offers.length) return { text: t('assistantProductUnavailable').replace('{product}', product.name) };
      return { text: t('assistantProductPrices').replace('{product}', product.name), offers };
    }
    const category = (state.products || []).some((item) => q.includes(normalizeAssistantText(item.category)));
    if (category) {
      const matching = (state.products || []).filter((item) => q.includes(normalizeAssistantText(item.category)));
      const available = matching.map((product) => ({ product, offer: bestOffer(product) })).filter((item) => item.offer).slice(0, 8);
      if (available.length) return { text: t('assistantCategoryResults'), products: available };
    }
  }

  if (/order|delivery|track|status|طلب|توصيل|وين|حالة/.test(q)) {
    if (/order|track|status|طلب|وين|حالة/.test(q)) {
      const orders = (state.orders || []).filter((order) => order.customerId === state.sessionId);
      if (orders.length) return { text: t('assistantOrderStatus').replace('{status}', t(orders[0].status)).replace('{id}', orders[0].id) };
      return { text: t('assistantNoOrders') };
    }
    return { text: t('assistantDeliveryInfo') };
  }
  if (/store|market|shop|متجر|سوق|محل/.test(q)) {
    const stores = state.stores || STORES;
    return stores.length
      ? { text: `${t('assistantStores')}: ${stores.map((store) => store.name).join(', ')}.` }
      : null;
  }
  return null;
}
