import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../AppContext.jsx';
import { Header } from '../components/Layout.jsx';
import { homeFor } from '../routes.js';
import brandLogo from '../assets/britdelivery-logo.svg';

export default function Login() {
  const { t, user, login, signup } = useApp();
  const nav = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState('');

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  function submit(e) {
    e.preventDefault();
    setError('');
    if (!form.email || !form.password || (mode === 'signup' && (!form.name || !form.phone))) return setError(t('fillAll'));
    if (mode === 'login') {
      const u = login(form.email, form.password);
      if (!u) return setError(t('wrongLogin'));
      nav(homeFor(u.role));
    } else {
      const u = signup(form.name, form.email, form.password, form.phone);
      if (u === 'used') return setError(t('emailUsed'));
      nav('/');
    }
  }

  return (
    <>
      <Header />
      <div className="container login-wrap">
        <div className="login-hero">
          <div className="brand light"><img className="logo-mark" src={brandLogo} alt="BritDelivery" /><span><b className="yellow">Brit</b>Delivery</span></div>
          <h2>{t('loginTitle')}</h2>
          <p>{t('loginSub')}</p>
        </div>
        <form className="card login-card" onSubmit={submit}>
          <h1>{mode === 'login' ? t('login') : t('signup')}</h1>
          {mode === 'signup' && (
            <>
              <label>{t('name')}<input value={form.name} onChange={set('name')} /></label>
              <label>{t('phone')}<input type="tel" autoComplete="tel" placeholder="+961 3 123 456" value={form.phone} onChange={set('phone')} /></label>
              <div className="muted small">{t('phoneHint')}</div>
            </>
          )}
          <label>{t('email')}<input type="email" value={form.email} onChange={set('email')} autoComplete="username" /></label>
          <label>{t('password')}<input type="password" value={form.password} onChange={set('password')} autoComplete="current-password" /></label>
          {error && <div className="error">{error}</div>}
          <button className="btn primary block" type="submit">{mode === 'login' ? t('login') : t('signup')}</button>
          <p className="muted">
            {mode === 'login' ? t('noAccount') : t('haveAccount')}{' '}
            <a href="#/login" onClick={(e) => { e.preventDefault(); setError(''); setMode(mode === 'login' ? 'signup' : 'login'); }}>
              {mode === 'login' ? t('signup') : t('login')}
            </a>
          </p>
        </form>
      </div>
    </>
  );
}
