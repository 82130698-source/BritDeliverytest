import mysql from 'mysql2/promise';
import { readFile } from 'node:fs/promises';
import { CATEGORIES } from '../client/src/data.js';
import { config } from './config.js';

const pool = mysql.createPool({
  ...config.mysql,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  supportBigNumbers: true,
  bigNumberStrings: false,
});
const icons = new Map(CATEGORIES.map(({ id, icon }) => [id, icon]));
const toJson = (value) => typeof value === 'string' ? JSON.parse(value || '{}') : (value || {});

async function setSetting(connection, key, value) {
  await connection.execute('INSERT INTO app_settings(`key`,value_json) VALUES (?,?) ON DUPLICATE KEY UPDATE value_json=VALUES(value_json)', [key, JSON.stringify(value)]);
}

async function replaceState(connection, state) {
  for (const table of ['ratings','order_items','orders','cart_items','carts','store_inventory','products','categories','stores','store_types','drivers','admins','customers','users']) {
    await connection.query(`DELETE FROM \`${table}\``);
  }

  for (const user of state.users || []) {
    await connection.execute('INSERT INTO users(id,name,email,password,role,phone) VALUES (?,?,?,?,?,?)', [Number(user.id), user.name || '', user.email || '', user.password || '', user.role, user.phone || '']);
    if (user.role === 'customer') await connection.execute('INSERT INTO customers(user_id,address) VALUES (?,?)', [Number(user.id), user.address || '']);
    if (user.role === 'admin') await connection.execute('INSERT INTO admins(user_id) VALUES (?)', [Number(user.id)]);
  }
  for (const driver of state.drivers || []) {
    const owner = (state.users || []).find((user) => Number(user.driverId) === Number(driver.id)) || (state.users || []).find((user) => user.role === 'driver' && user.name === driver.name);
    if (!owner) continue;
    await connection.execute('INSERT INTO drivers(id,user_id,rating,status,latitude,longitude,location_updated_at) VALUES (?,?,?,?,?,?,?)', [Number(driver.id), Number(owner.id), Number(driver.rating ?? 5), driver.status || 'available', driver.lat ?? null, driver.lng ?? null, driver.locationUpdatedAt ?? null]);
  }

  const typeNames = [...new Set((state.stores || []).map((store) => store.type || 'other'))];
  const typeIds = new Map(typeNames.map((name, index) => [name, index + 1]));
  for (const [name, id] of typeIds) await connection.execute('INSERT INTO store_types(id,name) VALUES (?,?)', [id, name]);
  for (const store of state.stores || []) {
    await connection.execute('INSERT INTO stores(id,type_id,name,phone,position,latitude,longitude,rating,delivery_minutes,delivery_fee,color) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [Number(store.id), typeIds.get(store.type || 'other'), store.name, store.phone || '', store.position || '', store.lat ?? null, store.lng ?? null, Number(store.rating ?? 5), store.time || '', Number(store.fee ?? 0), store.color || '']);
  }

  const categories = new Map();
  for (const product of state.products || []) if (product.category) categories.set(product.category, icons.get(product.category) || '📦');
  for (const [name, icon] of categories) await connection.execute('INSERT INTO categories(id,name,icon) VALUES (?,?,?)', [name, name, icon]);
  for (const product of state.products || []) await connection.execute('INSERT INTO products(id,category_id,name,emoji,alternative_product_id) VALUES (?,?,?,?,NULL)', [Number(product.id), product.category, product.name, product.emoji || '']);
  for (const product of state.products || []) if (product.altId != null) await connection.execute('UPDATE products SET alternative_product_id=? WHERE id=?', [Number(product.altId), Number(product.id)]);
  for (const product of state.products || []) for (const offer of product.offers || []) {
    await connection.execute('INSERT INTO store_inventory(store_id,product_id,price,stock,in_stock) VALUES (?,?,?,?,?)', [Number(offer.storeId), Number(product.id), Number(offer.price), offer.inStock ? 100 : 0, offer.inStock ? 1 : 0]);
  }

  for (const order of state.orders || []) {
    const { id, customerId, driverId, status, payment_method, delivery_address, subtotal, fee, discount, total, createdAt, etaMin, deliveredAt, driver_confirm, customer_confirm, driverPayout, ratedBy, items = [], ...extra } = order;
    await connection.execute('INSERT INTO orders(id,customer_id,driver_id,status,payment_method,delivery_address,subtotal,fees,discount,total,created_at,eta_minutes,delivered_at,driver_confirm,customer_confirm,driver_payout,rated_by,extra_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [Number(id), Number(customerId), driverId == null ? null : Number(driverId), status || 'waiting', payment_method || 'cash', delivery_address || '', Number(subtotal ?? 0), Number(fee ?? 0), Number(discount ?? 0), Number(total ?? 0), Number(createdAt ?? Date.now()), etaMin ?? null, deliveredAt ?? null, driver_confirm ? 1 : 0, customer_confirm ? 1 : 0, Number(driverPayout ?? 0), ratedBy ?? null, JSON.stringify(extra)]);
    for (const item of items) await connection.execute('INSERT INTO order_items(order_id,store_id,product_id,product_name,quantity,unit_price) VALUES (?,?,?,?,?,?)', [Number(id), Number(item.storeId), item.productId == null ? null : Number(item.productId), item.name || item.productName || 'Item', Number(item.qty), Number(item.price)]);
  }
  const cartOwner = (state.users || []).find((user) => Number(user.id) === Number(state.sessionId) && user.role === 'customer') || (state.users || []).find((user) => user.role === 'customer');
  if (cartOwner && (state.cart || []).length) {
    await connection.execute('INSERT INTO carts(id,customer_id,channel) VALUES (?,?,?)', [Number(cartOwner.id), Number(cartOwner.id), 'web']);
    for (const item of state.cart) await connection.execute('INSERT INTO cart_items(cart_id,store_id,product_id,quantity) VALUES (?,?,?,?)', [Number(cartOwner.id), Number(item.storeId), Number(item.productId), Number(item.qty)]);
  }
  const metadata = { ...state };
  for (const key of ['users','drivers','stores','products','orders','cart','assistantKnowledge']) delete metadata[key];
  await setSetting(connection, 'app_metadata', metadata);
}

export async function initializeDatabase(freshState) {
  const schema = await readFile(config.mysqlSchemaFile, 'utf8');
  for (const statement of schema.split(';').map((part) => part.trim()).filter(Boolean)) {
    if (/^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS/i.test(statement)) await pool.query(statement);
  }
  const [markers] = await pool.execute('SELECT value_json FROM app_settings WHERE `key`=?', ['database_initialized']);
  if (markers.length) return;
  const [[{ count }]] = await pool.query('SELECT COUNT(*) AS count FROM users');
  if (Number(count)) await setSetting(pool, 'database_initialized', true);
}

export async function readState(freshState) {
  const [metadataRows] = await pool.execute('SELECT value_json FROM app_settings WHERE `key`=?', ['app_metadata']);
  const [userRows] = await pool.query('SELECT u.*,c.address,d.id AS driver_id FROM users u LEFT JOIN customers c ON c.user_id=u.id LEFT JOIN drivers d ON d.user_id=u.id ORDER BY u.id');
  const users = userRows.map((row) => ({ id: Number(row.id), name: row.name, email: row.email, password: row.password, role: row.role, phone: row.phone, ...(row.address ? { address: row.address } : {}), ...(row.driver_id == null ? {} : { driverId: Number(row.driver_id) }) }));
  const [driverRows] = await pool.query('SELECT d.*,u.name,u.phone FROM drivers d JOIN users u ON u.id=d.user_id ORDER BY d.id');
  const drivers = driverRows.map((row) => ({ id: Number(row.id), name: row.name, phone: row.phone, rating: Number(row.rating), status: row.status, lat: row.latitude == null ? null : Number(row.latitude), lng: row.longitude == null ? null : Number(row.longitude), ...(row.location_updated_at == null ? {} : { locationUpdatedAt: Number(row.location_updated_at) }) }));
  const [storeRows] = await pool.query('SELECT s.*,t.name AS type FROM stores s JOIN store_types t ON t.id=s.type_id ORDER BY s.id');
  const stores = storeRows.map((row) => ({ id: Number(row.id), name: row.name, type: row.type, phone: row.phone, position: row.position, rating: Number(row.rating), time: row.delivery_minutes, fee: Number(row.delivery_fee), lat: row.latitude == null ? null : Number(row.latitude), lng: row.longitude == null ? null : Number(row.longitude), color: row.color }));
  const [productRows] = await pool.query('SELECT p.*,c.name AS category FROM products p JOIN categories c ON c.id=p.category_id ORDER BY p.id');
  const products = [];
  for (const row of productRows) {
    const [offers] = await pool.execute('SELECT store_id,price,in_stock FROM store_inventory WHERE product_id=? ORDER BY store_id', [row.id]);
    products.push({ id: Number(row.id), name: row.name, category: row.category, emoji: row.emoji, ...(row.alternative_product_id == null ? {} : { altId: Number(row.alternative_product_id) }), offers: offers.map((offer) => ({ storeId: Number(offer.store_id), price: Number(offer.price), inStock: Boolean(offer.in_stock) })) });
  }
  const [orderRows] = await pool.query('SELECT * FROM orders ORDER BY created_at DESC,id DESC');
  const orders = [];
  for (const row of orderRows) {
    const [items] = await pool.execute('SELECT store_id,product_id,product_name,quantity,unit_price FROM order_items WHERE order_id=? ORDER BY id', [row.id]);
    orders.push({ ...toJson(row.extra_json), id: Number(row.id), customerId: Number(row.customer_id), driverId: row.driver_id == null ? null : Number(row.driver_id), status: row.status, payment_method: row.payment_method, delivery_address: row.delivery_address, subtotal: Number(row.subtotal), fee: Number(row.fees), discount: Number(row.discount), total: Number(row.total), createdAt: Number(row.created_at), etaMin: row.eta_minutes, ...(row.delivered_at == null ? {} : { deliveredAt: Number(row.delivered_at) }), driver_confirm: Boolean(row.driver_confirm), customer_confirm: Boolean(row.customer_confirm), driverPayout: Number(row.driver_payout), ...(row.rated_by == null ? {} : { ratedBy: Number(row.rated_by) }), items: items.map((item) => ({ productId: item.product_id == null ? null : Number(item.product_id), name: item.product_name, storeId: Number(item.store_id), qty: Number(item.quantity), price: Number(item.unit_price) })) });
  }
  const [cartRows] = await pool.query('SELECT product_id,store_id,quantity FROM cart_items ORDER BY cart_id,store_id,product_id');
  const [knowledgeRows] = await pool.query('SELECT id,question,keywords,answer FROM assistant_knowledge ORDER BY id');
  const metadata = metadataRows.length ? toJson(metadataRows[0].value_json) : {};
  return { ...freshState, ...metadata, users, drivers, stores, products, orders, cart: cartRows.map((row) => ({ productId: Number(row.product_id), storeId: Number(row.store_id), qty: Number(row.quantity) })), assistantKnowledge: knowledgeRows.map((row) => ({ id: Number(row.id), question: row.question, keywords: row.keywords, answer: row.answer })) };
}

export async function updateDriverLocation(driverId, latitude, longitude, updatedAt = Date.now()) {
  const [result] = await pool.execute(
    'UPDATE drivers SET latitude=?,longitude=?,location_updated_at=? WHERE id=?',
    [latitude, longitude, updatedAt, driverId],
  );
  return result.affectedRows > 0;
}

export async function createAssistantKnowledge(entry) {
  const [[row]] = await pool.query('SELECT COALESCE(MAX(id),0)+1 AS next_id FROM assistant_knowledge');
  const id = Number(row.next_id);
  await pool.execute('INSERT INTO assistant_knowledge(id,question,keywords,answer) VALUES (?,?,?,?)', [id, entry.question, entry.keywords || '', entry.answer]);
  return { id, question: entry.question, keywords: entry.keywords || '', answer: entry.answer };
}

export async function isAdminUser(userId) {
  const [rows] = await pool.execute('SELECT id FROM users WHERE id=? AND role=\'admin\' LIMIT 1', [userId]);
  return rows.length > 0;
}

export async function updateAssistantKnowledge(id, entry) {
  const [result] = await pool.execute('UPDATE assistant_knowledge SET question=?,keywords=?,answer=? WHERE id=?', [entry.question, entry.keywords || '', entry.answer, id]);
  return result.affectedRows > 0;
}

export async function deleteAssistantKnowledge(id) {
  const [result] = await pool.execute('DELETE FROM assistant_knowledge WHERE id=?', [id]);
  return result.affectedRows > 0;
}

export async function readCustomerTracking(customerId) {
  const [rows] = await pool.execute(
    `SELECT o.id,o.status,o.driver_id,o.eta_minutes,o.delivered_at,o.driver_payout,
            d.status AS driver_status,d.latitude,d.longitude,d.location_updated_at,
            u.name AS driver_name,u.phone AS driver_phone
       FROM orders o
       LEFT JOIN drivers d ON d.id=o.driver_id
       LEFT JOIN users u ON u.id=d.user_id
      WHERE o.customer_id=?
      ORDER BY o.created_at DESC,o.id DESC`,
    [customerId],
  );
  return rows.map((row) => ({
    id: Number(row.id),
    status: row.status,
    driverId: row.driver_id == null ? null : Number(row.driver_id),
    etaMin: row.eta_minutes == null ? null : Number(row.eta_minutes),
    ...(row.delivered_at == null ? {} : { deliveredAt: Number(row.delivered_at) }),
    ...(row.driver_payout == null ? {} : { driverPayout: Number(row.driver_payout) }),
    ...(row.driver_id == null ? {} : {
      driver: {
        id: Number(row.driver_id), name: row.driver_name, phone: row.driver_phone,
        status: row.driver_status,
        lat: row.latitude == null ? null : Number(row.latitude),
        lng: row.longitude == null ? null : Number(row.longitude),
        ...(row.location_updated_at == null ? {} : { locationUpdatedAt: Number(row.location_updated_at) }),
      },
    }),
  }));
}

const assistantNormalize = (value) => String(value || '').toLocaleLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const assistantWords = (value) => assistantNormalize(value).split(' ').filter((word) => word.length > 1);

function assistantScore(question, candidates) {
  const normalized = assistantNormalize(question);
  const words = new Set(assistantWords(question));
  let score = 0;
  for (const candidate of candidates) {
    const text = assistantNormalize(candidate);
    if (!text) continue;
    if (normalized === text) score = Math.max(score, 1);
    else if (text.length > 4 && normalized.includes(text)) score = Math.max(score, 0.95);
    else {
      const terms = assistantWords(text);
      if (terms.length) score = Math.max(score, terms.filter((word) => words.has(word)).length / terms.length);
    }
  }
  return score;
}

// Assistant replies, matching phrases, products, prices, and markets are all read from MySQL.
export async function answerAssistant(question, language = 'en') {
  const [knowledgeRows] = await pool.query('SELECT id,question,keywords,answer FROM assistant_knowledge ORDER BY id');
  const [rows] = await pool.query(
    `SELECT p.id,p.name,p.emoji,p.alternative_product_id,c.name AS category,
            a.store_id,a.price,s.name AS store_name
       FROM products p JOIN categories c ON c.id=p.category_id
       LEFT JOIN store_inventory a ON a.product_id=p.id AND a.in_stock=1 AND a.stock>0
       LEFT JOIN stores s ON s.id=a.store_id
      ORDER BY p.id,a.price,s.id`,
  );
  const knowledge = knowledgeRows.map((entry) => ({
    ...entry,
    keywords: String(entry.keywords || '').split(',').map((keyword) => keyword.trim()).filter(Boolean),
  }));
  const suggestions = knowledge
    .filter((entry) => entry.keywords.includes('__suggestion__') && /\s+\(arabic\)$/i.test(entry.question) === (language === 'ar'))
    .map((entry) => entry.question.replace(/\s+\(arabic\)$/i, ''));
  const result = (answer, matchedProducts = []) => ({ answer, products: matchedProducts, suggestions });
  const entriesByQuestion = new Map();
  for (const entry of knowledge) {
    const baseQuestion = assistantNormalize(entry.question.replace(/\s+\(arabic\)$/i, ''));
    entriesByQuestion.set(baseQuestion, [...(entriesByQuestion.get(baseQuestion) || []), entry]);
  }
  const getKnowledge = (questionText) => {
    const entries = entriesByQuestion.get(assistantNormalize(questionText)) || [];
    return entries.find((entry) => /\s+\(arabic\)$/i.test(entry.question) === (language === 'ar')) || entries[0];
  };
  const productsById = new Map();
  for (const row of rows) {
    if (!productsById.has(Number(row.id))) productsById.set(Number(row.id), {
      id: Number(row.id), name: row.name, emoji: row.emoji, category: row.category,
      ...(row.alternative_product_id == null ? {} : { altId: Number(row.alternative_product_id) }), offers: [],
    });
    if (row.store_id != null) productsById.get(Number(row.id)).offers.push({
      storeId: Number(row.store_id), storeName: row.store_name, price: Number(row.price), inStock: true,
    });
  }
  const products = [...productsById.values()];
  const normalizedQuestion = assistantNormalize(question);
  const firstWord = normalizedQuestion.split(' ')[0];
  const questionLooksLikeFaq = new Set(['can','could','how','what','where','when','why','do','does','is','are','هل','كيف','ما','ماذا','اين','وين','شو']).has(firstWord);
  const rankedKnowledge = knowledge.filter((entry) => !entry.keywords.includes('__suggestion__')).map((entry) => ({
    entry,
    score: assistantScore(question, [entry.question, ...entry.keywords]),
  })).sort((a, b) => b.score - a.score);
  const faq = rankedKnowledge[0]?.score >= 0.6 ? rankedKnowledge[0].entry : null;

  const scoredProducts = products.map((product) => {
    const productEntry = getKnowledge(product.name);
    const categoryEntry = getKnowledge(product.category);
    const phrases = [product.name, ...(productEntry?.keywords || []), product.category, ...(categoryEntry?.keywords || [])];
    return { product, score: assistantScore(question, phrases) };
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name));
  const isShoppingRequest = /buy|want|need|looking|find|show|suggest|recommend|price|cost|cheap|available|stock|cart|product|item|اشتري|شراء|بدي|اريد|ابحث|اقترح|اضف|السلة|سعر|كم|منتج|متوفر/.test(normalizedQuestion);
  const hasMatchedKnowledgeTerm = rankedKnowledge.some(({ score }) => score >= 0.6);

  const explicitShoppingIntent = /buy|want|need|looking|find|show|suggest|recommend|price|cost|cheap|browse|have|sell|بدي|اريد|اشتري|شراء|ابحث|اقترح|سعر|كم/.test(normalizedQuestion);
  if (faq && questionLooksLikeFaq && !explicitShoppingIntent) return result(faq.answer);
  if (scoredProducts.length || isShoppingRequest || explicitShoppingIntent || hasMatchedKnowledgeTerm) {
    const ranked = scoredProducts.length ? scoredProducts : products.map((product) => ({ product, score: 0 }));
    const categoryMatch = scoredProducts.some(({ product }) => {
      const entry = getKnowledge(product.category);
      return entry && assistantScore(question, [product.category, ...entry.keywords]) >= 0.6;
    });
    const limit = categoryMatch ? 8 : 6;
    const budgetMatch = normalizedQuestion.match(/(?:under|below|less than|أقل من|اقل من|تحت)\s*(\d+(?:\.\d+)?)/);
    const maxPrice = budgetMatch ? Number(budgetMatch[1]) : null;
    const matches = ranked.map(({ product }) => {
      const offer = product.offers.sort((a, b) => a.price - b.price)[0];
      return offer ? { product: { id: product.id, name: product.name, emoji: product.emoji, category: product.category }, offer } : null;
    }).filter((match) => match && (maxPrice === null || match.offer.price <= maxPrice)).slice(0, limit);
    const matched = scoredProducts[0]?.product;
    const replyEntry = matched ? getKnowledge(matched.name) || getKnowledge(matched.category) : null;
    const answer = language === 'ar'
      ? (categoryMatch ? getKnowledge(matched?.category)?.answer : '') || getKnowledge('Product suggestions')?.answer || ''
      : replyEntry?.answer || faq?.answer || getKnowledge('Product suggestions')?.answer || '';
    if (matches.length) return result(answer.replaceAll('{product}', matched?.name || ''), matches);
    if (scoredProducts.length) return result(getKnowledge('No available products')?.answer || '');
    if (faq) return result(faq.answer);
  }
  if (faq) return result(faq.answer);
  const unknown = getKnowledge('Unknown question');
  return result(unknown?.answer || '');
}

export async function readAssistantSuggestions(language = 'en') {
  const [rows] = await pool.query('SELECT question FROM assistant_knowledge WHERE keywords=? ORDER BY id', ['__suggestion__']);
  return rows.filter((row) => /\s+\(arabic\)$/i.test(row.question) === (language === 'ar'))
    .map((row) => row.question.replace(/\s+\(arabic\)$/i, ''));
}

export async function saveState(state) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await replaceState(connection, state);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
}

export async function closeDatabase() { await pool.end(); }
