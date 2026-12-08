// All data is sample data kept in the browser (no database).
export const CATEGORIES = [
  { id: 'Cleaning', icon: '🧴' },
  { id: 'Pantry', icon: '🍝' },
  { id: 'Drinks', icon: '🥤' },
  { id: 'Dairy', icon: '🥛' },
  { id: 'Meals', icon: '🍔' },
  { id: 'Bakery', icon: '🥐' },
  { id: 'Fruit', icon: '🍎' },
  { id: 'Electronics', icon: '🎧' },
  { id: 'Clothing', icon: '👕' },
];

export const STORES = [
  { id: 1, name: 'Brital Market', type: 'supermarket', phone: '', rating: 4.7, time: '20-30 min', fee: 2, lat: 34.009, lng: 36.215, color: '#0F5C41' },
  { id: 2, name: 'Baalbek Mart', type: 'supermarket', phone: '', rating: 4.5, time: '30-40 min', fee: 2, lat: 34.001, lng: 36.218, color: '#2E6F8E' },
  { id: 3, name: 'Sultan Grill', type: 'restaurant', phone: '', rating: 4.8, time: '25-35 min', fee: 2, lat: 34.007, lng: 36.205, color: '#9B2D3F' },
  { id: 4, name: 'Fern Bakery', type: 'bakery', phone: '', rating: 4.6, time: '15-25 min', fee: 2, lat: 34.003, lng: 36.2, color: '#7A5C1E' },
];

// Local assistant replies are editable from Admin → AI assistant.
export const INITIAL_ASSISTANT_KNOWLEDGE = [
  { id: 1, question: 'Can I choose a different market for a product?', keywords: 'choose another market, change store, select market, choose store', answer: 'Yes. Select any in-stock market price on a product card before adding it to your cart. The selected store and price will be shown in your cart.' },
  { id: 2, question: 'Can I choose a different market for a product? (Arabic)', keywords: 'اختيار متجر آخر, تغيير المتجر, اختيار سوق, سعر متجر آخر', answer: 'نعم. اختر سعر أي متجر تتوفر فيه السلعة قبل إضافتها إلى السلة. سيظهر المتجر والسعر الذي اخترته في سلتك.' },
  { id: 3, question: 'How do I ask the assistant to build a cart?', keywords: 'build a cart, add items by chat, order by chat, make a basket', answer: 'Tell me the products or categories you need. You can include a budget, for example: cleaning supplies under $10.' },
  { id: 4, question: 'How do I ask the assistant to build a cart? (Arabic)', keywords: 'إنشاء سلة, إضافة منتجات بالمحادثة, اطلب بالمحادثة', answer: 'أخبرني بالمنتجات أو الفئات التي تحتاجها. يمكنك ذكر ميزانيتك أيضاً، مثلاً: مواد تنظيف بأقل من 10 دولارات.' },
  { id: 5, question: 'What happens if a product is out of stock?', keywords: 'out of stock, unavailable product, missing product', answer: 'Unavailable products are marked in the catalog. If an alternative is configured, the assistant will suggest it.' },
  { id: 6, question: 'What happens if a product is out of stock? (Arabic)', keywords: 'غير متوفر, نفد المخزون, منتج مفقود', answer: 'تظهر المنتجات غير المتوفرة بوضوح في القائمة. إذا كان هناك بديل محدد، سيقترحه المساعد.' },
  { id: 7, question: 'Can one order include products from more than one store?', keywords: 'multiple stores, different stores, several shops, more than one store', answer: 'Yes. Add products from different stores to your cart. A delivery fee is added for each store included in the order.' },
  { id: 8, question: 'هل يمكن أن يحتوي الطلب على منتجات من أكثر من متجر؟', keywords: 'أكثر من متجر, عدة متاجر, متاجر مختلفة, أكثر من سوق', answer: 'نعم. أضف منتجات من متاجر مختلفة إلى السلة. تُضاف رسوم توصيل لكل متجر ضمن الطلب.' },
  { id: 9, question: 'How can I track my delivery?', keywords: 'track order, delivery status, eta, driver location, where is my order', answer: 'Open Orders to see the order status, the assigned driver, and the estimated delivery time when available.' },
  { id: 10, question: 'كيف أتابع التوصيل؟', keywords: 'تتبع الطلب, حالة الطلب, وقت الوصول, موقع السائق, أين طلبي', answer: 'افتح صفحة الطلبات لمشاهدة حالة الطلب والسائق المعيّن ووقت الوصول المتوقع عند توفره.' },
  { id: 11, question: 'How is the delivery fee calculated?', keywords: 'delivery fee, delivery fees, store fee, shipping cost', answer: 'The delivery fee is calculated for each store in your cart. The fee for each store is shown in the cart before you place the order.' },
  { id: 12, question: 'كيف تُحسب رسوم التوصيل؟', keywords: 'رسوم التوصيل, أجرة التوصيل, رسوم المتجر', answer: 'تُحسب رسوم التوصيل لكل متجر في سلتك. تظهر الرسوم في السلة قبل تأكيد الطلب.' },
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

