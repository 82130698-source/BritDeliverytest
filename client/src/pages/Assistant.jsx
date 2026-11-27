import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../AppContext.jsx';
import { askAssistant, money } from '../utils.js';

export default function Assistant() {
  const { t, state, addToCart } = useApp();
  const location = useLocation();
  const [messages, setMessages] = useState([{ from: 'bot', text: t('assistantHello') }]);
  const [text, setText] = useState('');
  const started = useRef(false);

  function send(q) {
    if (!q.trim()) return;
    const r = askAssistant(q, state.products);
    const msgs = [{ from: 'me', text: q }];
    if (!r.found || !r.items.length) {
      msgs.push({ from: 'bot', text: t('aNone') });
    } else {
      const notes = [];
      r.alternatives.forEach((a) => notes.push(`${a.from.name} ${t('aAlt')} ${a.to.name}.`));
      if (r.dropped.length) notes.push(`${t('aDropped')}: ${r.dropped.map((d) => d.product.name).join(', ')}.`);
      msgs.push({ from: 'bot', text: t('aReply'), result: r, notes });
    }
    setMessages((m) => [...m, ...msgs]);
    setText('');
  }

  // question coming from the Home page
  useEffect(() => {
    const q = location.state?.q;
    if (q && !started.current) {
      started.current = true;
      send(q);
    }
  }, []);

  const addAll = (r, index) => {
    r.items.forEach((i) => addToCart(i.product.id, i.offer.storeId, i.qty));
    setMessages((m) => [...m, { from: 'bot', text: t('added') }]);
  };

  return (
    <>
      <div className="row-between">
        <h1>{t('assistant')}</h1>
        <span className="chip">{t('demoNote')}</span>
      </div>
      <div className="chat">
        {messages.map((m, i) => (
          <div key={i} className={'bubble ' + m.from}>
            <div>{m.text}</div>
            {m.result && (
              <div className="suggest">
                {m.result.items.map((it) => (
                  <div className="offer" key={it.product.id}>
                    <span>{it.product.emoji} {it.product.name}</span>
                    <span>{money(it.offer.price)}</span>
                  </div>
                ))}
                <div className="offer best">
                  <span>{t('aTotal')}</span>
                  <span>{money(m.result.total)}{m.result.budget !== null ? ` / ${t('aBudget')} ${money(m.result.budget)}` : ''}</span>
                </div>
                {m.notes.map((n, k) => <div key={k} className="muted small">{n}</div>)}
                <button className="btn primary" onClick={() => addAll(m.result, i)}>{t('addAll')}</button>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="chips">
        {['sug1', 'sug2', 'sug3'].map((k) => (
          <button key={k} className="chip-btn" onClick={() => send(t(k))}>{t(k)}</button>
        ))}
      </div>
      <form className="hero-form light" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('examplePh')} />
        <button className="btn primary" type="submit">{t('send')}</button>
      </form>
    </>
  );
}
