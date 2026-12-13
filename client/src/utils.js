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
