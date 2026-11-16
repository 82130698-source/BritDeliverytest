import { useApp } from '../AppContext.jsx';
import { Header } from '../components/Layout.jsx';
import MapView from '../components/MapView.jsx';
import { money, storeById } from '../utils.js';

export default function Driver() {
  const { t, state, user, customerPos, markDelivered, setDriverStatus, moveDriver } = useApp();
  const driver = state.drivers.find((d) => d.id === user.driverId);
  const mine = state.orders.filter((o) => o.driverId === driver.id);
  const active = mine.filter((o) => o.status === 'on_the_way');
  const done = mine.filter((o) => o.status === 'delivered');
  const earnings = done.length * 2;

  const first = active[0];
  const markers = [{ lat: driver.lat, lng: driver.lng, emoji: '🛵', label: driver.name }];
  if (first) {
    const s = storeById(first.storeId);
    markers.push({ ...s, emoji: '🏬', label: s.name });
    markers.push({ ...customerPos, emoji: '🏠', label: 'Home' });
  }

  return (
    <>
      <Header />
      <div className="container narrow">
        <div className="row-between"><h1>{t('driverPanel')}</h1><span className="chip">{driver.name}</span></div>

        <div className="card status">
          <span className={'dot ' + driver.status} />
          <b>{t(driver.status)}</b>
          <select value={driver.status} onChange={(e) => setDriverStatus(driver.id, e.target.value)} disabled={driver.status === 'busy'}>
            <option value="available">{t('available')}</option>
            <option value="offline">{t('offline')}</option>
            {driver.status === 'busy' && <option value="busy">{t('busy')}</option>}
          </select>
        </div>

        <div className="grid3">
          <div className="card"><div className="muted small">{t('earnings')}</div><b className="green big-num">{money(earnings)}</b></div>
          <div className="card"><div className="muted small">{t('rating')}</div><b className="green big-num">★ {driver.rating}</b></div>
          <div className="card"><div className="muted small">{t('completed')}</div><b className="green big-num">{done.length}</b></div>
        </div>

        <h2>{t('assigned')}</h2>
        {!active.length && <p className="muted">{t('noAssigned')}</p>}
        {active.map((o) => (
          <div className="card row-between" key={o.id}>
            <span><b>#{o.id}</b> <span className="pill">{t(o.status)}</span> <span className="muted small">{money(o.total)}</span></span>
            <button className="btn primary" onClick={() => markDelivered(o.id)}>{t('markDelivered')}</button>
          </div>
        ))}

        <MapView markers={markers} height={240} />
        <button className="btn ghost" onClick={() => moveDriver(driver.id)}>📍 {t('updateLoc')}</button>
      </div>
    </>
  );
}
