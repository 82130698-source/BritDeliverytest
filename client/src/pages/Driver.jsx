import { useState } from 'react';
import { useApp } from '../AppContext.jsx';
import { Header } from '../components/Layout.jsx';
import MapView from '../components/MapView.jsx';
import { money, storeById } from '../utils.js';

export default function Driver() {
  const { t, state, stores, user, customerPos, markDelivered, setDriverStatus, updateDriverLocation } = useApp();
  const [locationState, setLocationState] = useState('idle');
  const driver = state.drivers.find((d) => d.id === user.driverId);
  const [manualLat, setManualLat] = useState(String(driver.lat));
  const [manualLng, setManualLng] = useState(String(driver.lng));
  const mine = state.orders.filter((o) => o.driverId === driver.id);
  const active = mine.filter((o) => o.status === 'on_the_way');
  const done = mine.filter((o) => o.status === 'delivered');
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
  const monthDone = done.filter((o) => {
    const completedAt = o.deliveredAt ?? o.createdAt;
    return completedAt >= monthStart && completedAt < nextMonth;
  });
  const monthlyEarnings = monthDone.reduce((sum, order) => sum + (order.driverPayout ?? state.settings?.driverPayoutPerOrder ?? 2), 0);

  const updateLocation = () => {
    if (!navigator.geolocation) {
      setLocationState('unavailable');
      return;
    }
    setLocationState('loading');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        updateDriverLocation(driver.id, coords.latitude, coords.longitude);
        setLocationState('updated');
      },
      () => setLocationState('error'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
    );
  };

  const saveManualLocation = (event) => {
    event.preventDefault();
    const lat = Number(manualLat);
    const lng = Number(manualLng);
    if (!manualLat.trim() || !manualLng.trim() || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setLocationState('invalid');
      return;
    }
    updateDriverLocation(driver.id, lat, lng);
    setLocationState('updated');
  };

  const first = active[0];
  const markers = [{ lat: driver.lat, lng: driver.lng, emoji: '🛵', label: driver.name }];
  if (first) {
    const s = storeById(first.storeId, stores);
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

        <div className="grid4">
          <div className="card"><div className="muted small">{t('earnings')}</div><b className="green big-num">{money(monthlyEarnings)}</b></div>
          <div className="card"><div className="muted small">{t('monthlyOrders')}</div><b className="green big-num">{monthDone.length}</b></div>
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
        <button className="btn ghost" onClick={updateLocation} disabled={locationState === 'loading'}>
          📍 {locationState === 'loading' ? t('locationUpdating') : t('updateLoc')}
        </button>
        {locationState !== 'idle' && locationState !== 'loading' && (
          <p className={'small ' + (locationState === 'updated' ? 'green' : 'muted')} role="status">
            {t(locationState === 'updated' ? 'locationUpdated' : locationState === 'unavailable' ? 'locationUnavailable' : locationState === 'invalid' ? 'invalidLocation' : 'locationDenied')}
          </p>
        )}
        <form className="hero-form" onSubmit={saveManualLocation}>
          <input aria-label={t('latitude')} type="number" step="any" min="-90" max="90" value={manualLat} onChange={(e) => setManualLat(e.target.value)} placeholder={t('latitude')} />
          <input aria-label={t('longitude')} type="number" step="any" min="-180" max="180" value={manualLng} onChange={(e) => setManualLng(e.target.value)} placeholder={t('longitude')} />
          <button className="btn primary" type="submit">{t('saveLocation')}</button>
        </form>
      </div>
    </>
  );
}
