import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useApp } from '../AppContext.jsx';
import brandLogo from '../assets/britdelivery-logo.svg';
import { homeFor } from '../routes.js';

export function Header() {
  const { user, t, toggleLang, toggleTheme, theme, logout } = useApp();
  const nav = useNavigate();
  return (
    <header className="topbar">
      <Link className="brand" to={user ? homeFor(user.role) : '/'} aria-label="BritDelivery home">
        <img className="logo-mark" src={brandLogo} alt="BritDelivery" />
        <span><b>Brit</b>Delivery</span>
      </Link>
      <div className="top-actions">
        {user && <span className="chip">{user.role === 'driver' ? user.name : t(user.role)}</span>}
        <button className="btn ghost" onClick={toggleLang}>{t('langBtn')}</button>
        <button className="btn ghost" onClick={toggleTheme} aria-label="theme">{theme === 'light' ? '🌙' : '☀️'}</button>
        {user && (
          <button className="btn ghost" onClick={() => { logout(); nav('/login'); }}>{t('logout')}</button>
        )}
      </div>
    </header>
  );
}

// Layout for the customer pages: header + tabs
export function CustomerShell() {
  const { t, state } = useApp();
  const count = state.cart.reduce((s, c) => s + c.qty, 0);
  const tabs = [
    ['/', 'home'], ['/stores', 'stores'], ['/shop', 'shop'],
    ['/assistant', 'assistant'], ['/cart', 'cart'], ['/orders', 'orders'],
  ];
  return (
    <div className="customer-shell">
      <Header />
      <main className="container customer-container">
        <nav className="tabs">
          {tabs.map(([to, key]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => 'tab' + (isActive ? ' active' : '')}>
              {t(key)}{key === 'cart' && count > 0 ? ` (${count})` : ''}
            </NavLink>
          ))}
        </nav>
        <Outlet />
      </main>
      <footer className="customer-footer">
        <div className="customer-footer-inner">
          <div className="customer-footer-about">
            <Link className="customer-footer-brand" to="/" aria-label="BritDelivery home">
              <img className="logo-mark" src={brandLogo} alt="" />
              <span><b>Brit</b>Delivery</span>
            </Link>
            <p>{t('footerTagline')}</p>
          </div>
          <nav className="customer-footer-links" aria-label={t('footerExplore')}>
            <strong>{t('footerExplore')}</strong>
            <Link to="/stores">{t('stores')}</Link>
            <Link to="/shop">{t('shop')}</Link>
            <Link to="/assistant">{t('assistant')}</Link>
          </nav>
          <div className="customer-footer-note">
            <span className="customer-footer-mark" aria-hidden="true">✦</span>
            <span>{t('footerPromise')}</span>
          </div>
        </div>
        <div className="customer-footer-bottom">
          <span>© {new Date().getFullYear()} BritDelivery</span>
          <span>{t('footerLocal')}</span>
        </div>
      </footer>
    </div>
  );
}
