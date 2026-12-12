import { useEffect, useRef, useState } from 'react';
import { useApp } from '../AppContext.jsx';
import { Header } from '../components/Layout.jsx';
import MapView from '../components/MapView.jsx';
import { money, storeById } from '../utils.js';

export default function Driver() {
  const { t, lang, state, stores, user, customerPos, markDelivered, setDriverStatus, updateDriverLocation } = useApp();
  const [locationState, setLocationState] = useState('idle');
  const [liveTracking, setLiveTracking] = useState(false);
  const liveTimerRef = useRef(null);
  const positionPendingRef = useRef(false);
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

  useEffect(() => () => {
    if (liveTimerRef.current) window.clearInterval(liveTimerRef.current);
  }, []);

  const readAndSaveLocation = () => {
    if (!navigator.geolocation) {
      setLocationState('unavailable');
      return;
    }
    if (positionPendingRef.current) return;
    positionPendingRef.current = true;
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        setManualLat(String(coords.latitude));
        setManualLng(String(coords.longitude));
        const saved = await updateDriverLocation(driver.id, coords.latitude, coords.longitude);
        positionPendingRef.current = false;
        setLocationState(saved ? 'updated' : 'syncError');
      },
      () => {
        positionPendingRef.current = false;
        setLocationState('error');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
    );
  };

  const toggleLiveTracking = () => {
    if (liveTimerRef.current) {
      window.clearInterval(liveTimerRef.current);
      liveTimerRef.current = null;
      setLiveTracking(false);
      return;
    }
    if (!navigator.geolocation) {
      setLocationState('unavailable');
      return;
    }
    setLiveTracking(true);
    setLocationState('loading');
    readAndSaveLocation();
    liveTimerRef.current = window.setInterval(readAndSaveLocation, 10000);
  };

  const updateLocation = () => {
    if (!navigator.geolocation) {
      setLocationState('unavailable');
      return;
    }
    setLocationState('loading');
    readAndSaveLocation();
  };

  const saveManualLocation = async (event) => {
    event.preventDefault();
    const lat = Number(manualLat);
    const lng = Number(manualLng);
    if (!manualLat.trim() || !manualLng.trim() || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setLocationState('invalid');
      return;
    }
    const saved = await updateDriverLocation(driver.id, lat, lng);
    setLocationState(saved ? 'updated' : 'syncError');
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

        {active.length > 0 && (
          <div className="driver-order-notice" role="alert" aria-live="assertive">
            <span className="driver-order-notice-icon" aria-hidden="true">🔔</span>
            <div>
              <strong>{t(active.length === 1 ? 'driverOrderNotice' : 'driverOrdersNotice')}</strong>
              <p>{active.map((order) => `#${order.id}`).join(', ')}</p>
            </div>
          </div>
        )}

        <h2>{t('assigned')}</h2>
        {!active.length && <p className="muted">{t('noAssigned')}</p>}
        {active.map((o) => {
          const orderStores = [...new Set((o.items || []).map((item) => item.storeId))]
            .map((storeId) => storeById(storeId, stores)).filter(Boolean);
          return (
            <section className="card driver-order-card" key={o.id}>
              <div className="row-between">
                <span><b>#{o.id}</b> <span className="pill">{t(o.status)}</span></span>
                <b className="green">{money(o.total)}</b>
              </div>
              <h3>{lang === 'ar' ? 'استلم هذه المنتجات من كل متجر' : 'Pick up these items from each market'}</h3>
              {!orderStores.length && <p className="muted small">{lang === 'ar' ? 'تفاصيل المنتجات غير متاحة.' : 'Order item details are unavailable.'}</p>}
              {orderStores.map((market) => (
                <div className="card" key={market.id}>
                  <div className="row-between">
                    <strong>🏬 {market.name}</strong>
                    {market.phone && <a href={`tel:${market.phone}`}>{lang === 'ar' ? 'اتصل بالمتجر' : 'Call market'}</a>}
                  </div>
                  <ul>
                    {(o.items || []).filter((item) => item.storeId === market.id).map((item, index) => (
                      <li key={`${item.productId ?? item.name}-${index}`}>
                        <span>{item.name}</span><b>× {item.qty}</b>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <button className="btn primary block" onClick={() => markDelivered(o.id)}>{t('markDelivered')}</button>
            </section>
          );
        })}

        <MapView markers={markers} height={240} />
        <button className={'btn ' + (liveTracking ? 'accent' : 'primary')} onClick={toggleLiveTracking}>
          {t(liveTracking ? 'stopLiveLocation' : 'startLiveLocation')}
        </button>
        {liveTracking && <p className="muted small" role="status">{t('liveLocationEnabled')}</p>}
        <button className="btn ghost" onClick={updateLocation} disabled={locationState === 'loading'}>
          📍 {locationState === 'loading' ? t('locationUpdating') : t('updateLoc')}
        </button>
        {locationState !== 'idle' && locationState !== 'loading' && (
          <p className={'small ' + (locationState === 'updated' ? 'green' : 'muted')} role="status">
            {t(locationState === 'updated' ? 'locationUpdated' : locationState === 'syncError' ? 'locationSyncFailed' : locationState === 'unavailable' ? 'locationUnavailable' : locationState === 'invalid' ? 'invalidLocation' : 'locationDenied')}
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
