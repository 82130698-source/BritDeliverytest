import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../AppContext.jsx';
import { answerAssistantQuestion, matchAssistantKnowledge, money } from '../utils.js';

export default function Assistant() {
  const { t, state, addToCart } = useApp();
  const location = useLocation();
  const [messages, setMessages] = useState([{ from: 'bot', text: t('assistantHello') }]);
  const [text, setText] = useState('');
  const started = useRef(false);

  function send(q) {
    if (!q.trim()) return;
    const reply = matchAssistantKnowledge(q, state.assistantKnowledge || [])?.answer
      ? { text: matchAssistantKnowledge(q, state.assistantKnowledge || []).answer }
      : answerAssistantQuestion(q, state, t);
    const msgs = [{ from: 'me', text: q }];
    msgs.push(reply
      ? { from: 'bot', ...reply }
      : { from: 'bot', text: t('assistantUnknown'), suggestions: ['sug1', 'sug2', 'sug3', 'assistantAskPrice', 'assistantAskOrder'] });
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
        <span className="chip">{t('localAssistant')}</span>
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
            {m.offers && <div className="suggest">{m.offers.map(({ store, price }) => <div className="offer" key={store.id}><span>{store.name}</span><b>{money(price)}</b></div>)}</div>}
            {m.products && <div className="suggest">{m.products.map(({ product, offer }) => <button key={product.id} className="offer offer-choice" onClick={() => addToCart(product.id, offer.storeId)}><span>{product.emoji} {product.name} · {offer.price}</span><b>{t('addToCart')}</b></button>)}</div>}
            {m.suggestions && <div className="chips">{m.suggestions.map((key) => <button key={key} className="chip-btn" onClick={() => send(t(key))}>{t(key)}</button>)}</div>}
          </div>
        ))}
      </div>
      <div className="chips">
        {['sug1', 'sug2', 'sug3', 'assistantAskPrice', 'assistantAskOrder'].map((k) => (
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
