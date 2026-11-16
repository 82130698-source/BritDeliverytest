import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../AppContext.jsx';
import { money, storeById } from '../utils.js';

export default function Cart() {
  const { t, state, setQty, placeOrder } = useApp();
  const nav = useNavigate();
  const lines = state.cart.map((c) => {
    const p = state.products.find((x) => x.id === c.productId);
    const offer = p.offers.find((o) => o.storeId === c.storeId);
    return { ...c, p, price: offer.price };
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
  const fee = new Set(lines.map((l) => l.storeId)).size * 2;

  return (
    <>
      <h1>{t('cartTitle')}</h1>
      <div className="card">
        {lines.map((l) => (
          <div className="cart-line" key={l.productId + '-' + l.storeId}>
            <span className="emoji">{l.p.emoji}</span>
            <div className="grow">
              <b>{l.p.name}</b>
              <div className="muted small">{storeById(l.storeId).name} · {money(l.price)}</div>
            </div>
            <div className="qty">
              <button onClick={() => setQty(l.productId, l.storeId, l.qty - 1)}>−</button>
              <span>{l.qty}</span>
              <button onClick={() => setQty(l.productId, l.storeId, l.qty + 1)}>+</button>
            </div>
            <b className="line-total">{money(l.price * l.qty)}</b>
            <button className="btn ghost" onClick={() => setQty(l.productId, l.storeId, 0)}>{t('remove')}</button>
          </div>
        ))}
        <div className="sum"><span>{t('subtotal')}</span><span>{money(subtotal)}</span></div>
        <div className="sum"><span>{t('deliveryFee')}</span><span>{money(fee)}</span></div>
        <div className="sum total"><span>{t('total')}</span><span>{money(subtotal + fee)}</span></div>
        <button className="btn accent block" onClick={() => { placeOrder(); nav('/orders'); }}>{t('placeOrder')}</button>
      </div>
    </>
  );
}
