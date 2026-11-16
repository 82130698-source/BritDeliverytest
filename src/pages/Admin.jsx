import { useState } from 'react';
import { useApp } from '../AppContext.jsx';
import { Header } from '../components/Layout.jsx';
import { money, rankDrivers, storeById } from '../utils.js';

const TABS = [
  ['overview', '📊', 'overview'], ['orders', '📦', 'ordersN'], ['dispatch', '🧭', 'dispatch'],
  ['drivers', '🛵', 'drivers'], ['products', '🧺', 'products'], ['stores', '🏬', 'storesAdmin'],
  ['users', '👥', 'users'], ['settings', '⚙️', 'settings'],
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

export default function Admin() {
  const { t, state, stores, toggleStock, assignDriver, dispatchOrder, resetDemo } = useApp();
  const [tab, setTab] = useState('overview');

  const orders = state.orders;
  const waiting = orders.filter((o) => o.status === 'waiting');
  const customers = state.users.filter((u) => u.role === 'customer');
  const online = state.drivers.filter((d) => d.status !== 'offline').length;
  const outCount = state.products.filter((p) => p.offers.every((o) => !o.inStock)).length;
  const revenue = orders.reduce((s, o) => s + o.total, 0);
  const driverName = (id) => state.drivers.find((d) => d.id === id)?.name ?? '-';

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

        <main>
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
              {!waiting.length && <p className="muted">{t('noWaiting')}</p>}
              {waiting.map((o) => {
                const ranked = rankDrivers(state.drivers, storeById(o.storeId));
                return (
                  <div className="card" key={o.id}>
                    <div className="row-between">
                      <b>#{o.id} · {storeById(o.storeId).name}</b>
                      <button className="btn accent" onClick={() => dispatchOrder(o.id)} disabled={!ranked.length}>{t('dispatch')}</button>
                    </div>
                    {!ranked.length && <p className="muted">{t('noDrivers')}</p>}
                    {ranked.map((r, i) => (
                      <div className={'offer' + (i === 0 ? ' best' : '')} key={r.driver.id}>
                        <span>{r.driver.name} · ★ {r.driver.rating} · {r.km.toFixed(1)} {t('km')}</span>
                        <span>
                          {t('score')} {r.score.toFixed(2)}{' '}
                          <button className="btn ghost" onClick={() => assignDriver(o.id, r.driver.id)}>{t('assign')}</button>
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
              head={[t('name'), t('status'), t('rating'), 'Lat', 'Lng']}
              rows={state.drivers.map((d) => [d.name, t(d.status), '★ ' + d.rating, d.lat.toFixed(4), d.lng.toFixed(4)])}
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
            <Table
              head={[t('name'), 'Type', t('rating'), t('deliveryFee'), 'Time']}
              rows={stores.map((s) => [s.name, t(s.type), '★ ' + s.rating, money(s.fee), s.time])}
            />
          )}

          {tab === 'users' && (
            <Table
              head={[t('name'), t('email'), t('role')]}
              rows={state.users.map((u) => [u.name, u.email, t(u.role)])}
            />
          )}

          {tab === 'settings' && (
            <div className="card">
              <p className="muted">{t('resetNote')}</p>
              <button className="btn primary" onClick={() => { if (confirm(t('resetDemo') + '?')) resetDemo(); }}>{t('resetDemo')}</button>
            </div>
          )}
        </main>
      </div>
    </>
  );
}
