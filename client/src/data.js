// All data is sample data kept in the browser (no database).
export const CATEGORIES = [
  { id: 'Cleaning', icon: '🧴' },
  { id: 'Pantry', icon: '🍝' },
  { id: 'Drinks', icon: '🥤' },
  { id: 'Dairy', icon: '🥛' },
  { id: 'Meals', icon: '🍔' },
  { id: 'Bakery', icon: '🥐' },
];

export const STORES = [
  { id: 1, name: 'Brital Market', type: 'supermarket', phone: '', rating: 4.7, time: '20-30 min', fee: 2, lat: 34.009, lng: 36.215, color: '#0F5C41' },
  { id: 2, name: 'Baalbek Mart', type: 'supermarket', phone: '', rating: 4.5, time: '30-40 min', fee: 2, lat: 34.001, lng: 36.218, color: '#2E6F8E' },
  { id: 3, name: 'Sultan Grill', type: 'restaurant', phone: '', rating: 4.8, time: '25-35 min', fee: 2, lat: 34.007, lng: 36.205, color: '#9B2D3F' },
  { id: 4, name: 'Fern Bakery', type: 'bakery', phone: '', rating: 4.6, time: '15-25 min', fee: 2, lat: 34.003, lng: 36.2, color: '#7A5C1E' },
];

// Customer delivery point (demo)
export const CUSTOMER_POS = { lat: 33.9965, lng: 36.2065 };

export const INITIAL_USERS = [
  { id: 1, name: 'Admin', email: 'admin@brit.test', password: 'admin123', role: 'admin', phone: '' },
  { id: 2, name: 'Ali', email: 'ali@brit.test', password: 'driver123', role: 'driver', driverId: 1, phone: '' },
  { id: 3, name: 'Mhmd', email: 'mhd@brit.test', password: 'driver123', role: 'driver', driverId: 2, phone: '' },
  { id: 4, name: 'Sami', email: 'sami@brit.test', password: 'driver123', role: 'driver', driverId: 3, phone: '' },
  { id: 5, name: 'Customer', email: 'customer@brit.test', password: 'customer123', role: 'customer', phone: '' },
];

export const INITIAL_DRIVERS = [
  { id: 1, name: 'Ali', status: 'available', lat: 34.012, lng: 36.22, rating: 4.8, phone: '' },
  { id: 2, name: 'Mhmd', status: 'available', lat: 33.995, lng: 36.23, rating: 4.4, phone: '' },
  { id: 3, name: 'Sami', status: 'available', lat: 34.02, lng: 36.21, rating: 4.6, phone: '' },
];

// offers = price of the product in each store. altId = replacement if out of stock.
const o = (storeId, price, inStock = true) => ({ storeId, price, inStock });
export const INITIAL_PRODUCTS = [
  { id: 1, name: 'Dish soap', category: 'Cleaning', emoji: '🧼', offers: [o(1, 2.5), o(2, 2.2)] },
  { id: 2, name: 'Floor cleaner', category: 'Cleaning', emoji: '🧹', offers: [o(1, 4.0), o(2, 4.5)] },
  { id: 3, name: 'Laundry powder', category: 'Cleaning', emoji: '🪣', offers: [o(1, 6.8, false), o(2, 6.2, false)], altId: 4 },
  { id: 4, name: 'Laundry liquid', category: 'Cleaning', emoji: '🧴', offers: [o(1, 7.4), o(2, 7.9)] },
  { id: 5, name: 'Rice 2 kg', category: 'Pantry', emoji: '🍚', offers: [o(1, 3.9), o(2, 3.6)] },
  { id: 6, name: 'Olive oil 1 L', category: 'Pantry', emoji: '🫒', offers: [o(1, 9.5), o(2, 10.0)] },
  { id: 7, name: 'Pasta', category: 'Pantry', emoji: '🍝', offers: [o(1, 1.4), o(2, 1.6)] },
  { id: 8, name: 'Orange juice', category: 'Drinks', emoji: '🍊', offers: [o(1, 2.2), o(2, 2.0)] },
  { id: 9, name: 'Water 6 pack', category: 'Drinks', emoji: '💧', offers: [o(1, 2.8), o(2, 3.0)] },
  { id: 10, name: 'Milk 1 L', category: 'Dairy', emoji: '🥛', offers: [o(1, 1.8), o(2, 1.7)] },
  { id: 11, name: 'Labneh', category: 'Dairy', emoji: '🧈', offers: [o(1, 3.2), o(2, 3.5)] },
  { id: 12, name: 'White cheese', category: 'Dairy', emoji: '🧀', offers: [o(1, 5.5, false), o(2, 5.1, false)], altId: 11 },
  { id: 13, name: 'Chicken shawarma', category: 'Meals', emoji: '🌯', offers: [o(3, 4.5)] },
  { id: 14, name: 'Beef burger', category: 'Meals', emoji: '🍔', offers: [o(3, 6.0)] },
  { id: 15, name: 'Mixed grill', category: 'Meals', emoji: '🍖', offers: [o(3, 12.0)] },
  { id: 16, name: 'Zaatar manousheh', category: 'Bakery', emoji: '🫓', offers: [o(4, 1.5)] },
  { id: 17, name: 'Croissant', category: 'Bakery', emoji: '🥐', offers: [o(4, 1.2)] },
  { id: 18, name: 'Arabic bread', category: 'Bakery', emoji: '🍞', offers: [o(4, 0.8), o(1, 1.0), o(2, 0.9)] },
];

