import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../AppContext.jsx';
import { isInStock, money, storeById } from '../utils.js';

export default function Cart() {
  const { t, state, stores, setQty, placeOrder } = useApp();
  const [orderError, setOrderError] = useState('');
  const nav = useNavigate();
  const lines = state.cart.map((c) => {
    const p = state.products.find((x) => x.id === c.productId);
    const offer = p?.offers?.find((o) => o.storeId === c.storeId);
    return { ...c, p, price: offer?.price ?? 0, available: isInStock(offer) };
  });

  if (!lines.length) {
    return (
      <div className="empty">
        <div className="emoji big">🛒</div>
        <h1>{t('cartTitle')}</h1>
        <p className="muted">{t('cartEmpty')}</p>
        <Link className="btn primary" to="/shop">{t('browse')}</Link>
      </div>
    );
  }

  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const fee = [...new Set(lines.map((line) => line.storeId))].reduce((sum, storeId) => {
    const store = stores.find((item) => item.id === storeId);
    return sum + (store?.fee ?? state.settings?.deliveryFeePerStore ?? 2);
  }, 0);
  const minimumOrder = state.settings?.minimumOrderAmount ?? 0;

  return (
    <>
      <h1>{t('cartTitle')}</h1>
      <div className="card">
        {lines.map((l) => (
          <div className="cart-line" key={l.productId + '-' + l.storeId}>
            <span className="emoji">{l.p.emoji}</span>
            <div className="grow">
              <b>{l.p.name}</b>
              <div className="muted small">{storeById(l.storeId, stores).name} · {money(l.price)}</div>
              {!l.available && <div className="pill red">{t('outOfStock')}</div>}
            </div>
            <div className="qty">
              <button onClick={() => setQty(l.productId, l.storeId, l.qty - 1)}>−</button>
              <span>{l.qty}</span>
              <button onClick={() => setQty(l.productId, l.storeId, l.qty + 1)} disabled={!l.available}>+</button>
            </div>
            <b className="line-total">{money(l.price * l.qty)}</b>
            <button className="btn ghost" onClick={() => setQty(l.productId, l.storeId, 0)}>{t('remove')}</button>
          </div>
        ))}
        <div className="sum"><span>{t('subtotal')}</span><span>{money(subtotal)}</span></div>
        <div className="sum"><span>{t('deliveryFee')}</span><span>{money(fee)}</span></div>
        <div className="sum total"><span>{t('total')}</span><span>{money(subtotal + fee)}</span></div>
        {lines.some((line) => !line.available) && <p className="error" role="status">{t('cartStockError')}</p>}
        {subtotal < minimumOrder && <p className="error" role="status">{t('minimumOrderError').replace('{amount}', money(minimumOrder))}</p>}
        {orderError && <p className="error" role="status">{orderError}</p>}
        <button className="btn accent block" disabled={lines.some((line) => !line.available)} onClick={() => { setOrderError(''); const result = placeOrder(); if (result === 'belowMinimum') return setOrderError(t('minimumOrderError').replace('{amount}', money(minimumOrder))); if (result === 'outOfStock') return setOrderError(t('cartStockError')); if (result) nav('/orders'); }}>{t('placeOrder')}</button>
      </div>
    </>
  );
}
