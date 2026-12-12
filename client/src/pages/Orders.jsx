import { useEffect } from 'react';
import { useApp } from '../AppContext.jsx';
import MapView from '../components/MapView.jsx';
import { money, storeById } from '../utils.js';

const progress = { waiting: 15, on_the_way: 55, delivered: 100 };

export default function Orders() {
  const { t, state, user, customerPos, stores, refreshTracking } = useApp();
  const mine = state.orders.filter((o) => o.customerId === user.id);

  useEffect(() => {
    let active = true;
    const refresh = () => { if (active) refreshTracking(user.id); };
    refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user.id]);

  if (!mine.length) return <><h1>{t('orders')}</h1>{user.phone && <p className="muted">{t('yourPhone')}: <a href={`tel:${user.phone}`}>{user.phone}</a></p>}<p className="muted">{t('noOrders')}</p></>;

  return (
    <>
      <h1>{t('orders')}</h1>
      {user.phone && <p className="muted">{t('yourPhone')}: <a href={`tel:${user.phone}`}>{user.phone}</a></p>}
      {mine.map((o) => {
        const store = storeById(o.storeId, stores);
        const orderedStores = [...new Set(o.items.map((item) => item.storeId))]
          .map((id) => stores.find((entry) => entry.id === id)).filter(Boolean);
        const driver = state.drivers.find((d) => d.id === o.driverId);
        const markers = [{ ...store, emoji: '🏬', label: store.name }];
        if (driver && o.status !== 'delivered') markers.push({ lat: driver.lat, lng: driver.lng, emoji: '🛵', label: driver.name });
        markers.push({ ...customerPos, emoji: '🏠', label: 'Home' });
        return (
          <div className="card order" key={o.id}>
            <div className="row-between">
              <b>{t('orderNo')} #{o.id}</b>
              <b className="green big-num">{money(o.total)}</b>
            </div>
            <div className="bar"><div className="bar-fill" style={{ width: progress[o.status] + '%' }} /><span>{t(o.status)}</span></div>
            <div className="muted small">
              {o.items.map((i) => `${i.name} ×${i.qty} (${storeById(i.storeId, stores)?.name ?? ''})`).join(', ')}
            </div>
            {driver && (
              <div className="muted">
                {t('driverLabel')}: {driver.name}{o.status === 'on_the_way' ? ` · ${t('eta')} ~${o.etaMin} ${t('min')}` : ''}
              </div>
            )}
            <div className="order-contacts">
              {orderedStores.filter((entry) => entry.phone).map((entry) => <a key={entry.id} href={`tel:${entry.phone}`}>{entry.name}: {entry.phone}</a>)}
              {driver?.phone && <a href={`tel:${driver.phone}`}>{t('driverLabel')} {driver.name}: {driver.phone}</a>}
            </div>
            <MapView markers={markers} height={200} />
          </div>
        );
      })}
    </>
  );
}
