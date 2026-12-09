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
