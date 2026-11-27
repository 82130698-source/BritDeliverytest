import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../AppContext.jsx';
import { CATEGORIES } from '../data.js';

export function StoreCard({ s, extra }) {
  return (
    <Link to={`/shop?store=${s.id}`} className="card store store-link">
      <div className="store-img" style={{ background: s.color }}>{s.name[0]}</div>
      <div className="store-body">
        <b>{s.name}</b>
        <div className="muted">★ {s.rating} · {s.time}{extra}</div>
        {s.phone && <div className="muted small store-phone">☎ {s.phone}</div>}
      </div>
    </Link>
  );
}

export default function Home() {
  const { t, stores } = useApp();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const go = (e) => { e.preventDefault(); nav('/assistant', { state: { q } }); };
  return (
    <>
      <section className="hero">
        <h1>{t('heroTitle')}</h1>
        <p>{t('heroSub')}</p>
        <form onSubmit={go} className="hero-form">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('examplePh')} />
          <button className="btn accent" type="submit">{t('askAssistant')}</button>
        </form>
      </section>

      <h2>{t('shopByCategory')}</h2>
      <div className="cats">
        {CATEGORIES.map((c) => (
          <Link key={c.id} to={`/shop?cat=${c.id}`} className="card cat">
            <span className="emoji">{c.icon}</span>{t('cat_' + c.id)}
          </Link>
        ))}
      </div>

      <div className="row-between"><h2>{t('stores')}</h2><Link className="btn ghost" to="/stores">{t('seeAll')}</Link></div>
      <div className="grid4">{stores.map((s) => <StoreCard key={s.id} s={s} />)}</div>

      <div className="grid4 features">
        {[['⚖️', 'f1t', 'f1d'], ['💬', 'f2t', 'f2d'], ['🛵', 'f3t', 'f3d']].map(([e, a, b]) => (
          <div className="card" key={a}><div className="emoji">{e}</div><b>{t(a)}</b><div className="muted">{t(b)}</div></div>
        ))}
      </div>
    </>
  );
}
