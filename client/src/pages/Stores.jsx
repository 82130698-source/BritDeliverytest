import { useState } from 'react';
import { useApp } from '../AppContext.jsx';
import { StoreCard } from './Home.jsx';

export default function Stores() {
  const { t, stores, state } = useApp();
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const count = (id) => state.products.filter((p) => p.offers.some((o) => o.storeId === id)).length;
  const list = stores.filter(
    (s) => (type === 'all' || s.type === type) && s.name.toLowerCase().includes(q.toLowerCase())
  );
  return (
    <>
      <h1>{t('stores')}</h1>
      <input className="search" placeholder={t('searchStores')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips">
        {['all', 'supermarket', 'restaurant', 'bakery', 'electronics', 'clothing', 'fruit'].map((k) => (
          <button key={k} className={'chip-btn' + (type === k ? ' on' : '')} onClick={() => setType(k)}>{t(k)}</button>
        ))}
      </div>
      <div className="grid4">
        {list.map((s) => (
          <StoreCard key={s.id} s={s} extra={` · $${s.fee.toFixed(2)} · ${count(s.id)} ${t('items')}`} />
        ))}
      </div>
    </>
  );
}
