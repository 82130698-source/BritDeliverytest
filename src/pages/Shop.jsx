import { useSearchParams } from 'react-router-dom';
import { useApp } from '../AppContext.jsx';
import { CATEGORIES } from '../data.js';
import { bestOffer, money, storeById } from '../utils.js';

function ProductCard({ p }) {
  const { t, addToCart, state } = useApp();
  const best = bestOffer(p);
  const alt = !best && p.altId ? state.products.find((x) => x.id === p.altId) : null;
  const altOffer = alt && bestOffer(alt);

  return (
    <div className="card product">
      <div className="thumb">{p.emoji}</div>
      <b>{p.name}</b>
      <span className="pill">{t('cat_' + p.category)}</span>
      <div className="offers">
        {p.offers.map((o) => {
          const isBest = best && o.storeId === best.storeId;
          return (
            <div key={o.storeId} className={'offer' + (isBest ? ' best' : '')}>
              <span>{storeById(o.storeId).name}</span>
              <span>{money(o.price)}{isBest ? ' ✓' : ''}</span>
            </div>
          );
        })}
      </div>
      {best && (
        <button className="btn primary block" onClick={() => addToCart(p.id, best.storeId)}>
          {t('addToCart')} · {money(best.price)}
        </button>
      )}
      {!best && (
        <>
          <div className="pill red">{t('outOfStock')}</div>
          {altOffer && (
            <>
              <div className="muted small">{t('availableAlt')}: {alt.name} · {money(altOffer.price)}</div>
              <button className="btn accent block" onClick={() => addToCart(alt.id, altOffer.storeId)}>{t('addToCart')}</button>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function Shop() {
  const { t, state } = useApp();
  const [params, setParams] = useSearchParams();
  const cat = params.get('cat') || 'all';
  const list = state.products.filter((p) => cat === 'all' || p.category === cat);
  return (
    <>
      <div className="chips">
        <button className={'chip-btn' + (cat === 'all' ? ' on' : '')} onClick={() => setParams({})}>{t('all')}</button>
        {CATEGORIES.map((c) => (
          <button key={c.id} className={'chip-btn' + (cat === c.id ? ' on' : '')} onClick={() => setParams({ cat: c.id })}>
            {c.icon} {t('cat_' + c.id)}
          </button>
        ))}
      </div>
      <div className="grid4">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </>
  );
}
