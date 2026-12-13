import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../AppContext.jsx';
import { CATEGORIES } from '../data.js';
import { bestOffer, isInStock, money, storeById } from '../utils.js';

function ProductCard({ p, storeId }) {
  const { t, addToCart, state, stores } = useApp();
  const [chosenStoreId, setChosenStoreId] = useState(null);
  const visibleOffers = storeId ? p.offers.filter((offer) => offer.storeId === Number(storeId)) : p.offers;
  const cheapest = bestOffer({ ...p, offers: visibleOffers });
  const chosenOffer = visibleOffers.find((offer) => offer.storeId === chosenStoreId && isInStock(offer));
  const best = chosenOffer || cheapest;
  const alt = !best && p.altId ? state.products.find((x) => x.id === p.altId) : null;
  const altOffer = alt && bestOffer({ ...alt, offers: storeId ? alt.offers.filter((offer) => offer.storeId === Number(storeId)) : alt.offers });

  return (
    <div className="card product">
      <div className="thumb">{p.emoji}</div>
      <b>{p.name}</b>
      <span className="pill">{t('cat_' + p.category)}</span>
      {!storeId && <span className="muted small market-choice-hint">{t('marketChoiceHint')}</span>}
      {visibleOffers.length > 1 ? (
        <div className="market-dropdown">
          <select
            className="market-select"
            value={best?.storeId ?? ''}
            onChange={(event) => setChosenStoreId(Number(event.target.value))}
            aria-label={`${t('chooseMarket')}: ${p.name}`}
          >
            {!best && <option value="" disabled>{t('outOfStock')}</option>}
            {visibleOffers.map((offer) => {
              const name = storeById(offer.storeId, stores)?.name ?? '';
              const isLowest = cheapest?.storeId === offer.storeId;
              const suffix = !isInStock(offer) ? ` · ${t('outOfStock')}` : isLowest ? ` · ${t('lowestPrice')}` : '';
              return (
                <option key={offer.storeId} value={offer.storeId} disabled={!isInStock(offer)}>
                  {name} · {money(offer.price)}{suffix}
                </option>
              );
            })}
          </select>
        </div>
      ) : best ? (
        <div className="offer best single-market-offer">
          <span>{storeById(best.storeId, stores)?.name ?? ''}</span>
          <span>{money(best.price)} ✓</span>
        </div>
      ) : null}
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
  const { t, state, stores } = useApp();
  const [params, setParams] = useSearchParams();
  const cat = params.get('cat') || 'all';
  const storeId = params.get('store');
  const selectedStore = stores.find((store) => store.id === Number(storeId));
  const list = state.products.filter((p) =>
    (cat === 'all' || p.category === cat) && (!selectedStore || p.offers.some((offer) => offer.storeId === selectedStore.id))
  );
  return (
    <>
      <div className="row-between shop-heading">
        <h1>{selectedStore ? selectedStore.name : t('shop')}</h1>
        {selectedStore && <button className="btn ghost" onClick={() => setParams(cat === 'all' ? {} : { cat })}>{t('browseAllStores')}</button>}
      </div>
      <div className="chips">
        <button className={'chip-btn' + (cat === 'all' ? ' on' : '')} onClick={() => setParams(selectedStore ? { store: selectedStore.id } : {})}>{t('all')}</button>
        {CATEGORIES.map((c) => (
          <button key={c.id} className={'chip-btn' + (cat === c.id ? ' on' : '')} onClick={() => setParams(selectedStore ? { store: selectedStore.id, cat: c.id } : { cat: c.id })}>
            {c.icon} {t('cat_' + c.id)}
          </button>
        ))}
      </div>
      {!list.length && <p className="muted">{t('noStoreProducts')}</p>}
      <div className="grid4">{list.map((p) => <ProductCard key={p.id} p={p} storeId={selectedStore?.id} />)}</div>
    </>
  );
}
