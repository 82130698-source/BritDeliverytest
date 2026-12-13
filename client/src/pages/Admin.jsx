import { useEffect, useState } from 'react';
import { useApp } from '../AppContext.jsx';
import { Header } from '../components/Layout.jsx';
import { CATEGORIES } from '../data.js';
import { money, rankDrivers, storeById } from '../utils.js';

const TABS = [
  ['overview', '📊', 'overview'], ['orders', '📦', 'ordersN'], ['dispatch', '🧭', 'dispatch'],
  ['drivers', '🛵', 'drivers'], ['products', '🧺', 'products'], ['stores', '🏬', 'storesAdmin'],
  ['users', '👥', 'users'], ['assistant', '💬', 'assistant'], ['settings', '⚙️', 'settings'],
];

function Table({ head, rows }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function RevenueWaterfall({ subtotal, fees, total, labels, format }) {
  const safeTotal = Math.max(total, 0);
  const salesShare = safeTotal ? Math.max(0, subtotal) / safeTotal : 0;
  const ringRadius = 58;
  const circumference = 2 * Math.PI * ringRadius;
  const salesLength = circumference * Math.min(salesShare, 1);
  const feesLength = circumference - salesLength;
  return (
    <div className="revenue-donut-wrap" role="img" aria-label={`${labels.title}: ${labels.sales} ${format(subtotal)}, ${labels.fees} ${format(fees)}, ${labels.total} ${format(total)}`}>
      <svg className="revenue-donut" viewBox="0 0 180 180" aria-hidden="true">
        <circle className="donut-track" cx="90" cy="90" r={ringRadius} />
        {safeTotal > 0 && <>
          <circle className="donut-sales" cx="90" cy="90" r={ringRadius} strokeDasharray={`${salesLength} ${circumference}`} />
          {fees > 0 && <circle className="donut-fees" cx="90" cy="90" r={ringRadius} strokeDasharray={`${feesLength} ${circumference}`} strokeDashoffset={-salesLength} />}
        </>}
        <text className="donut-total-label" x="90" y="82" textAnchor="middle">{labels.total}</text>
        <text className="donut-total-value" x="90" y="106" textAnchor="middle">{format(total)}</text>
      </svg>
      <div className="revenue-donut-legend">
        <div><span className="donut-key sales" /><span>{labels.sales}</span><b>{format(subtotal)}</b></div>
        <div><span className="donut-key fees" /><span>{labels.fees}</span><b>{format(fees)}</b></div>
      </div>
    </div>
  );
}

function OrderStatusChart({ orders, t }) {
  const statuses = [
    { key: 'waiting', color: 'waiting' },
    { key: 'on_the_way', color: 'onway' },
    { key: 'delivered', color: 'delivered' },
  ].map((item) => ({ ...item, count: orders.filter((order) => order.status === item.key).length }));
  const max = Math.max(...statuses.map((status) => status.count), 1);

  return <div className="status-chart" role="img" aria-label={t('ordersByStatus')}>
    {statuses.map((status) => (
      <div className="status-chart-row" key={status.key}>
        <span>{t(status.key)}</span>
        <div className="status-track"><div className={`status-fill ${status.color}`} style={{ width: `${(status.count / max) * 100}%` }} /></div>
        <b>{status.count}</b>
      </div>
    ))}
  </div>;
}

function AdminSettings({ settings = {}, onSave, t }) {
  const [draft, setDraft] = useState({
    deliveryFeePerStore: settings.deliveryFeePerStore ?? 2,
    driverPayoutPerOrder: settings.driverPayoutPerOrder ?? 2,
    minimumOrderAmount: settings.minimumOrderAmount ?? 0,
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDraft({
      deliveryFeePerStore: settings.deliveryFeePerStore ?? 2,
      driverPayoutPerOrder: settings.driverPayoutPerOrder ?? 2,
      minimumOrderAmount: settings.minimumOrderAmount ?? 0,
    });
  }, [settings.deliveryFeePerStore, settings.driverPayoutPerOrder, settings.minimumOrderAmount]);

  const fields = [
    ['deliveryFeePerStore', 'deliveryFeePerStore', 'deliveryFeeSettingHelp'],
    ['driverPayoutPerOrder', 'driverPayoutPerOrder', 'driverPayoutSettingHelp'],
    ['minimumOrderAmount', 'minimumOrderAmount', 'minimumOrderSettingHelp'],
  ];

  const save = (event) => {
    event.preventDefault();
    const success = onSave(Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, Number(value)])));
    setSaved(success);
  };

  return (
    <form className="admin-settings" onSubmit={save}>
      <div className="settings-intro"><span className="settings-icon">⚙️</span><div><h2>{t('operationalSettings')}</h2><p className="muted">{t('settingsDescription')}</p></div></div>
      <div className="settings-grid">
        {fields.map(([key, label, help]) => (
          <label className="card setting-card" key={key}>
            <span className="setting-label">{t(label)}</span>
            <span className="setting-help muted small">{t(help)}</span>
            <span className="setting-input-wrap"><span aria-hidden="true">$</span><input type="number" min="0" max="100000" step="0.01" required value={draft[key]} onChange={(e) => { setSaved(false); setDraft({ ...draft, [key]: e.target.value }); }} /></span>
          </label>
        ))}
      </div>
      <div className="settings-footer">
        {saved && <span className="small green" role="status">✓ {t('settingsSaved')}</span>}
        <button className="btn primary" type="submit">{t('saveSettings')}</button>
      </div>
    </form>
  );
}

function StoreManagement({ stores, products, defaultFee, t, updatePhone, addStore, addStoreProduct, toggleStock, updateStoreProductPrice, removeStoreProduct }) {
  const [selectedStoreId, setSelectedStoreId] = useState(() => stores[0]?.id ?? '');
  const [storeForm, setStoreForm] = useState({ name: '', type: 'supermarket', phone: '', fee: String(defaultFee), time: '20-30 min', lat: '34.009', lng: '36.215' });
  const [productForm, setProductForm] = useState({ name: '', category: 'Cleaning', price: '' });
  const [priceDrafts, setPriceDrafts] = useState({});
  const [message, setMessage] = useState('');
  const selectedStore = stores.find((store) => store.id === Number(selectedStoreId)) || stores[0];
  const storeProducts = selectedStore
    ? products.filter((product) => product.offers.some((offer) => offer.storeId === selectedStore.id))
    : [];

  const createStore = (event) => {
    event.preventDefault();
    const result = addStore(storeForm);
    if (typeof result === 'number') {
      setSelectedStoreId(result);
      setStoreForm({ name: '', type: 'supermarket', phone: '', fee: String(defaultFee), time: '20-30 min', lat: storeForm.lat, lng: storeForm.lng });
      setMessage('storeCreated');
    } else setMessage('invalidStore');
  };

  const createProduct = (event) => {
    event.preventDefault();
    if (!selectedStore) return;
    const result = addStoreProduct(selectedStore.id, productForm);
    setMessage(result === 'ok' ? 'storeProductCreated' : result === 'exists' ? 'storeProductExists' : 'invalidStoreProduct');
    if (result === 'ok') setProductForm({ name: '', category: 'Cleaning', price: '' });
  };

  const savePrice = (product, offer) => {
    const key = `${selectedStore.id}:${product.id}`;
    const value = priceDrafts[key] ?? String(offer.price);
    if (!updateStoreProductPrice(product.id, selectedStore.id, value)) {
      setMessage('invalidPrice');
      return;
    }
    setPriceDrafts((drafts) => { const next = { ...drafts }; delete next[key]; return next; });
    setMessage('storeProductPriceSaved');
  };

  const deleteOffer = (product) => {
    if (!window.confirm(`${t('removeProductConfirm')} ${product.name}?`)) return;
    removeStoreProduct(product.id, selectedStore.id);
    setMessage('storeProductRemoved');
  };

  return (
    <div className="store-management">
      <form className="card user-create" onSubmit={createStore}>
        <div className="user-create-heading"><span className="user-create-icon" aria-hidden="true">🏬</span><div><h2>{t('addStore')}</h2><p className="muted small">{t('addStoreDescription')}</p></div></div>
        <div className="user-fields">
          <label>{t('name')}<input required value={storeForm.name} onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })} /></label>
          <label>{t('storeType')}<select value={storeForm.type} onChange={(e) => setStoreForm({ ...storeForm, type: e.target.value })}><option value="supermarket">{t('supermarket')}</option><option value="restaurant">{t('restaurant')}</option><option value="bakery">{t('bakery')}</option><option value="electronics">{t('electronics')}</option><option value="clothing">{t('clothing')}</option><option value="fruit">{t('fruitStore')}</option></select></label>
          <label>{t('phone')}<input type="tel" value={storeForm.phone} onChange={(e) => setStoreForm({ ...storeForm, phone: e.target.value })} /></label>
          <label>{t('deliveryFee')}<input required type="number" min="0" step="0.01" value={storeForm.fee} onChange={(e) => setStoreForm({ ...storeForm, fee: e.target.value })} /></label>
          <label>{t('deliveryTime')}<input value={storeForm.time} onChange={(e) => setStoreForm({ ...storeForm, time: e.target.value })} /></label>
          <label>{t('latitude')}<input required type="number" step="any" min="-90" max="90" value={storeForm.lat} onChange={(e) => setStoreForm({ ...storeForm, lat: e.target.value })} /></label>
          <label>{t('longitude')}<input required type="number" step="any" min="-180" max="180" value={storeForm.lng} onChange={(e) => setStoreForm({ ...storeForm, lng: e.target.value })} /></label>
        </div>
        <div className="user-create-footer">
          {message && <p className={'small user-form-message ' + (message === 'storeCreated' || message === 'storeProductCreated' || message === 'storeProductPriceSaved' || message === 'storeProductRemoved' ? 'success' : 'failure')} role="status">{t(message)}</p>}
          <button className="btn primary user-submit" type="submit">＋ {t('addStore')}</button>
        </div>
      </form>

      <section className="card store-picker-card">
        <div className="row-between"><div><h2>{t('stores')}</h2><p className="muted small">{t('chooseStoreToManage')}</p></div><span className="chip">{stores.length}</span></div>
        <div className="store-picker">
          {stores.map((store) => (
            <button type="button" key={store.id} className={'store-picker-option' + (store.id === selectedStore?.id ? ' selected' : '')} aria-pressed={store.id === selectedStore?.id} onClick={() => { setSelectedStoreId(store.id); setMessage(''); }}>
              <span className="store-picker-mark" style={{ background: store.color }}>🏬</span>
              <span className="store-picker-info"><b>{store.name}</b><small>{t(store.type)} · {money(store.fee)}</small></span>
              <span className="store-picker-count">{products.filter((product) => product.offers.some((offer) => offer.storeId === store.id)).length}</span>
            </button>
          ))}
        </div>
      </section>

      {selectedStore && (
        <section className="card store-product-panel">
          <div className="row-between store-product-heading"><div><h2>{selectedStore.name}</h2><p className="muted small">{t('manageStoreProducts')}</p></div><input className="phone-input" aria-label={t('phone')} type="tel" placeholder={t('phone')} value={selectedStore.phone || ''} onChange={(e) => updatePhone('stores', selectedStore.id, e.target.value)} /></div>
          <form className="store-product-form" onSubmit={createProduct}>
            <label>{t('productName')}<input required value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} /></label>
            <label>{t('category')}<select value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}>{CATEGORIES.map((category) => <option key={category.id} value={category.id}>{t('cat_' + category.id)}</option>)}</select></label>
            <label>{t('price')}<input required type="number" min="0" step="0.01" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} /></label>
            <button className="btn primary" type="submit">＋ {t('addProduct')}</button>
          </form>
          {!storeProducts.length && <p className="muted store-empty">{t('noProductsAtStore')}</p>}
          <div className="store-product-list">
            {storeProducts.map((product) => {
              const offer = product.offers.find((item) => item.storeId === selectedStore.id);
              const key = `${selectedStore.id}:${product.id}`;
              return (
                <div className="store-product-row" key={product.id}>
                  <div className="store-product-info"><span className="store-product-emoji">{product.emoji}</span><span><b>{product.name}</b><small>{t('cat_' + product.category)}</small></span></div>
                  <div className="store-product-controls">
                    <label className="price-control"><span className="muted small">{t('price')}</span><input aria-label={`${t('price')} ${product.name}`} type="number" min="0" step="0.01" value={priceDrafts[key] ?? String(offer.price)} onChange={(e) => setPriceDrafts({ ...priceDrafts, [key]: e.target.value })} /></label>
                    <button type="button" className="btn ghost" onClick={() => savePrice(product, offer)}>{t('savePrice')}</button>
                    <button type="button" className={'chip-btn' + (offer.inStock ? ' on' : '')} onClick={() => toggleStock(product.id, selectedStore.id)}>{offer.inStock ? t('stock') : t('outOfStock')}</button>
                    <button type="button" className="btn ghost danger" onClick={() => deleteOffer(product)}>{t('remove')}</button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

function AssistantKnowledge({ entries = [], t, addReply, updateReply, deleteReply }) {
  const blank = { question: '', keywords: '', answer: '' };
  const [draft, setDraft] = useState(blank);
  const [drafts, setDrafts] = useState({});
  const [notice, setNotice] = useState('');
  const saveNew = async (event) => {
    event.preventDefault();
    const result = await addReply(draft);
    setNotice(result === 'invalid' || result === 'forbidden' ? 'invalid' : 'saved');
    if (result !== 'invalid' && result !== 'forbidden') setDraft(blank);
  };
  const saveExisting = async (entry) => {
    const saved = await updateReply(entry.id, drafts[entry.id] || entry);
    setNotice(saved ? 'saved' : 'invalid');
  };
  const removeEntry = async (id) => {
    const deleted = await deleteReply(id);
    setNotice(deleted ? 'deleted' : 'invalid');
  };
  return <section className="assistant-knowledge">
    <form className="card user-create" onSubmit={saveNew}>
      <div className="user-create-heading"><span className="user-create-icon" aria-hidden="true">💬</span><div><h2>{t('assistantKnowledge')}</h2><p className="muted small">{t('assistantKnowledgeHelp')}</p></div></div>
      <div className="user-fields">
        <label>{t('assistantQuestion')}<input required value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} /></label>
        <label>{t('assistantKeywords')}<input value={draft.keywords} onChange={(e) => setDraft({ ...draft, keywords: e.target.value })} /></label>
        <label className="assistant-answer-field">{t('assistantAnswer')}<textarea required rows="3" value={draft.answer} onChange={(e) => setDraft({ ...draft, answer: e.target.value })} /></label>
      </div>
      <div className="user-create-footer">{notice && <span className="small green" role="status">{notice === 'saved' ? '✓ ' + t('assistantReplySaved') : notice === 'deleted' ? t('assistantReplyDeleted') : t('invalidAssistantReply')}</span>}<button className="btn primary user-submit">＋ {t('assistantAddReply')}</button></div>
    </form>
    {entries.map((entry) => {
      const current = drafts[entry.id] || entry;
      return <div className="card assistant-reply-card" key={entry.id}>
        <label>{t('assistantQuestion')}<input value={current.question} onChange={(e) => setDrafts({ ...drafts, [entry.id]: { ...current, question: e.target.value } })} /></label>
        <label>{t('assistantKeywords')}<input value={current.keywords || ''} onChange={(e) => setDrafts({ ...drafts, [entry.id]: { ...current, keywords: e.target.value } })} /></label>
        <label>{t('assistantAnswer')}<textarea rows="3" value={current.answer} onChange={(e) => setDrafts({ ...drafts, [entry.id]: { ...current, answer: e.target.value } })} /></label>
        <div className="top-actions"><button type="button" className="btn primary" onClick={() => saveExisting(entry)}>{t('assistantSaveReply')}</button><button type="button" className="btn ghost danger" onClick={() => removeEntry(entry.id)}>{t('assistantDeleteReply')}</button></div>
      </div>;
    })}
  </section>;
}

export default function Admin() {
  const { t, state, stores, toggleStock, assignDriver, dispatchOrder, setDispatchMode, updatePhone, addUser, addStore, addStoreProduct, updateStoreProductPrice, removeStoreProduct, updateAdminSettings, addAssistantReply, updateAssistantReply, deleteAssistantReply, refreshUsers } = useApp();
  const [tab, setTab] = useState('overview');
  const [newUser, setNewUser] = useState({ name: '', email: '', phone: '', password: '', role: 'customer' });
  const [userMessage, setUserMessage] = useState('');
  const [usersRefreshing, setUsersRefreshing] = useState(false);
  const [usersRefreshMessage, setUsersRefreshMessage] = useState('');

  const orders = state.orders;
  const waiting = orders.filter((o) => o.status === 'waiting');
  const customers = state.users.filter((u) => u.role === 'customer');
  const online = state.drivers.filter((d) => d.status !== 'offline').length;
  const outCount = state.products.filter((p) => p.offers.every((o) => !o.inStock)).length;
  const revenue = orders.reduce((s, o) => s + o.total, 0);
  const productSales = orders.reduce((s, o) => s + (o.subtotal ?? (o.total - (o.fee || 0))), 0);
  const deliveryFees = orders.reduce((s, o) => s + (o.fee || 0), 0);
  const driverName = (id) => state.drivers.find((d) => d.id === id)?.name ?? '-';

  const createUser = (event) => {
    event.preventDefault();
    const result = addUser(newUser);
    setUserMessage(result === 'ok' ? 'userCreated' : result === 'used' ? 'emailUsed' : 'invalidUser');
    if (result === 'ok') setNewUser({ name: '', email: '', phone: '', password: '', role: 'customer' });
  };

  const syncUsers = async () => {
    setUsersRefreshing(true);
    const ok = await refreshUsers();
    setUsersRefreshing(false);
    setUsersRefreshMessage(ok ? 'usersRefreshed' : 'usersRefreshFailed');
  };

  useEffect(() => {
    if (tab === 'users') syncUsers();
  }, [tab]);

  const stat = (icon, label, value) => (
    <div className="card" key={label}><div className="emoji">{icon}</div><div className="muted small">{label}</div><b className="green big-num">{value}</b></div>
  );

  return (
    <>
      <Header />
      <div className="container admin">
        <aside className="side">
          {TABS.map(([id, icon, key]) => (
            <button key={id} className={'side-btn' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>{icon} {t(key)}</button>
          ))}
        </aside>

        <main key={tab} className="admin-page-transition">
          <h1>{t(TABS.find((x) => x[0] === tab)[2])}</h1>

          {tab === 'overview' && (
            <>
              <div className="grid4">
                {stat('📦', t('ordersN'), orders.length)}
                {stat('⏳', t('waitingN'), waiting.length)}
                {stat('💰', t('revenue'), money(revenue))}
                {stat('👥', t('customers'), customers.length)}
                {stat('🛵', t('driversOnline'), `${online}/${state.drivers.length}`)}
                {stat('⚠️', t('outOfStockN'), outCount)}
              </div>
              <div className="dashboard-charts">
                <section className="card dashboard-chart-card">
                  <div className="chart-heading"><h2>{t('revenueBreakdown')}</h2></div>
                  <RevenueWaterfall subtotal={productSales} fees={deliveryFees} total={revenue} format={money} labels={{ title: t('revenueBreakdown'), sales: t('productSales'), fees: t('deliveryFees'), total: t('totalRevenue') }} />
                </section>
                <section className="card dashboard-chart-card">
                  <h2>{t('ordersByStatus')}</h2>
                  <OrderStatusChart orders={orders} t={t} />
                </section>
              </div>
              <h2>{t('latest')}</h2>
              {orders.slice(0, 5).map((o) => (
                <div className="card row-between" key={o.id}>
                  <span><b>#{o.id}</b> <span className="pill">{t(o.status)}</span></span><b>{money(o.total)}</b>
                </div>
              ))}
            </>
          )}

          {tab === 'orders' && (
            <Table
              head={['#', t('customers'), t('status'), t('driverLabel'), t('total')]}
              rows={orders.map((o) => [o.id, state.users.find((u) => u.id === o.customerId)?.name, t(o.status), driverName(o.driverId), money(o.total)])}
            />
          )}

          {tab === 'dispatch' && (
            <>
              <p className="muted">{t('dispatchNote')}</p>
              <div className="card">
                <div className="row-between">
                  <b>{t('dispatchMode')}</b>
                  <div className="top-actions">
                    <button className={'btn ' + (state.dispatchMode === 'auto' ? 'accent' : 'ghost')} aria-pressed={state.dispatchMode === 'auto'} onClick={() => setDispatchMode('auto')}>{t('autoAi')}</button>
                    <button className={'btn ' + (state.dispatchMode === 'manual' ? 'accent' : 'ghost')} aria-pressed={state.dispatchMode === 'manual'} onClick={() => setDispatchMode('manual')}>{t('adminManual')}</button>
                  </div>
                </div>
                <p className="muted small">{t(state.dispatchMode === 'auto' ? 'autoModeHelp' : 'manualModeHelp')}</p>
              </div>
              {!waiting.length && <p className="muted">{t('noWaiting')}</p>}
              {waiting.map((o) => {
                const ranked = rankDrivers(state.drivers, storeById(o.storeId, stores));
                return (
                  <div className="card" key={o.id}>
                    <div className="row-between">
                      <b>#{o.id} · {storeById(o.storeId, stores).name}</b>
                      {state.dispatchMode === 'auto' && ranked.length > 0 && <button className="btn accent" onClick={() => dispatchOrder(o.id)}>{t('dispatchNow')}</button>}
                    </div>
                    {!ranked.length && <p className="muted">{t('noDrivers')}</p>}
                    {ranked.map((r, i) => (
                      <div className={'offer' + (i === 0 ? ' best' : '')} key={r.driver.id}>
                        <span>{r.driver.name} · ★ {r.driver.rating} · {r.km.toFixed(1)} {t('km')}</span>
                        <span>
                          {t('score')} {r.score.toFixed(2)}{' '}
                          {state.dispatchMode === 'manual' && <button className="btn ghost" onClick={() => assignDriver(o.id, r.driver.id)}>{t('assign')}</button>}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </>
          )}

          {tab === 'drivers' && (
            <Table
              head={[t('name'), t('status'), t('rating'), t('phone'), 'Lat', 'Lng']}
              rows={state.drivers.map((d) => [d.name, t(d.status), '★ ' + d.rating, <input className="phone-input" type="tel" value={d.phone || ''} placeholder={t('phone')} onChange={(e) => updatePhone('drivers', d.id, e.target.value)} />, d.lat.toFixed(4), d.lng.toFixed(4)])}
            />
          )}

          {tab === 'products' && (
            <Table
              head={['', t('products'), ...stores.map((s) => s.name)]}
              rows={state.products.map((p) => [
                p.emoji, p.name,
                ...stores.map((s) => {
                  const o = p.offers.find((x) => x.storeId === s.id);
                  return o ? (
                    <button key={s.id} className={'chip-btn' + (o.inStock ? ' on' : '')} onClick={() => toggleStock(p.id, s.id)}>
                      {money(o.price)} · {o.inStock ? t('stock') : t('outOfStock')}
                    </button>
                  ) : '—';
                }),
              ])}
            />
          )}

          {tab === 'stores' && (
            <StoreManagement
              stores={stores}
              products={state.products}
              defaultFee={state.settings?.deliveryFeePerStore ?? 2}
              t={t}
              updatePhone={updatePhone}
              addStore={addStore}
              addStoreProduct={addStoreProduct}
              toggleStock={toggleStock}
              updateStoreProductPrice={updateStoreProductPrice}
              removeStoreProduct={removeStoreProduct}
            />
          )}

          {tab === 'users' && (
            <>
              <div className="row-between users-refresh-bar">
                <p className="muted small">{t('usersDatabaseNote')}</p>
                <button type="button" className="btn ghost" onClick={syncUsers} disabled={usersRefreshing}>{usersRefreshing ? t('refreshing') : t('refreshUsers')}</button>
              </div>
              {usersRefreshMessage && <p className="small muted" role="status">{t(usersRefreshMessage)}</p>}
              <form className="card user-create" onSubmit={createUser}>
                <div className="user-create-heading">
                  <span className="user-create-icon" aria-hidden="true">＋</span>
                  <div><h2>{t('addUser')}</h2><p className="muted small">{t('addUserDescription')}</p></div>
                </div>
                <div className="user-fields">
                  <label>{t('name')}<input required autoComplete="name" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} /></label>
                  <label>{t('email')}<input required type="email" autoComplete="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} /></label>
                  <label>{t('phone')}<input type="tel" autoComplete="tel" value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} /></label>
                  <label>{t('password')}<input required type="password" minLength="6" autoComplete="new-password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} /></label>
                </div>
                <fieldset className="user-role-picker">
                  <legend>{t('role')}</legend>
                  <div className="user-role-options">
                    {['customer', 'driver', 'admin'].map((role) => (
                      <button key={role} type="button" className={'user-role-option' + (newUser.role === role ? ' selected' : '')} aria-pressed={newUser.role === role} onClick={() => setNewUser({ ...newUser, role })}>
                        <span className="user-role-icon" aria-hidden="true">{{ customer: '🛍️', driver: '🛵', admin: '🛡️' }[role]}</span>
                        <span>{t(role)}</span>
                        <span className="user-role-check" aria-hidden="true">{newUser.role === role ? '✓' : ''}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className="user-create-footer">
                  {userMessage && <p className={'small user-form-message ' + (userMessage === 'userCreated' ? 'success' : 'failure')} role="status">{t(userMessage)}</p>}
                  <button className="btn primary user-submit" type="submit"><span aria-hidden="true">＋</span> {t('addUser')}</button>
                </div>
              </form>
              <Table
                head={[t('name'), t('email'), t('phone'), t('role')]}
                rows={state.users.map((u) => [u.name, u.email, <input className="phone-input" type="tel" value={u.phone || ''} placeholder={t('phone')} onChange={(e) => updatePhone('users', u.id, e.target.value)} />, t(u.role)])}
              />
            </>
          )}

          {tab === 'settings' && (
            <AdminSettings settings={state.settings} onSave={updateAdminSettings} t={t} />
          )}

          {tab === 'assistant' && <AssistantKnowledge entries={state.assistantKnowledge || []} t={t} addReply={addAssistantReply} updateReply={updateAssistantReply} deleteReply={deleteAssistantReply} />}
        </main>
      </div>
    </>
  );
}
