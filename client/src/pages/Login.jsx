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
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState('');

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!form.email || !form.password || (mode === 'signup' && (!form.name || !form.phone))) return setError(t('fillAll'));
    if (mode === 'login') {
      const u = await login(form.email, form.password);
      if (!u) return setError(t('wrongLogin'));
      nav(homeFor(u.role));
    } else {
      const u = await signup(form.name, form.email, form.password, form.phone);
      if (u === 'used') return setError(t('emailUsed'));
      if (u === 'invalid') return setError(t('wrongLogin'));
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
          <label>{t('password')}<span className="login-password-field"><input type={showPassword ? 'text' : 'password'} value={form.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /><button type="button" className="password-visibility" aria-label={showPassword ? t('hidePassword') : t('showPassword')} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{showPassword ? <><path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.7 4.3 10 7-0.5 1.1-1.3 2.2-2.3 3.2M6.2 6.2C4.1 7.6 2.6 9.7 2 12c1.3 2.7 5 7 10 7 1.1 0 2.1-.2 3-.5"/></> : <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></>}</svg></button></span></label>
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
