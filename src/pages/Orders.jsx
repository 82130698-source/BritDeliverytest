import { useApp } from '../AppContext.jsx';
import MapView from '../components/MapView.jsx';
import { money, storeById } from '../utils.js';

const progress = { waiting: 15, on_the_way: 55, delivered: 100 };

export default function Orders() {
  const { t, state, user, customerPos } = useApp();
  const mine = state.orders.filter((o) => o.customerId === user.id);

  if (!mine.length) return <><h1>{t('orders')}</h1><p className="muted">{t('noOrders')}</p></>;

  return (
    <>
      <h1>{t('orders')}</h1>
      {mine.map((o) => {
        const store = storeById(o.storeId);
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
              {o.items.map((i) => `${i.name} ×${i.qty} (${storeById(i.storeId).name})`).join(', ')}
            </div>
            {driver && (
              <div className="muted">
                {t('driverLabel')}: {driver.name}{o.status === 'on_the_way' ? ` · ${t('eta')} ~${o.etaMin} ${t('min')}` : ''}
              </div>
            )}
            <MapView markers={markers} height={200} />
          </div>
        );
      })}
    </>
  );
}
