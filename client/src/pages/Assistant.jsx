import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../AppContext.jsx';
import { money, storeById } from '../utils.js';

export default function Assistant() {
  const { t, lang, stores, addToCart } = useApp();
  const location = useLocation();
  const [messages, setMessages] = useState([{ from: 'bot', text: t('assistantHello') }]);
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [quickSuggestions, setQuickSuggestions] = useState([]);
  const started = useRef(false);

  useEffect(() => {
    fetch(`/api/assistant/suggestions?language=${lang}`)
      .then((response) => response.ok ? response.json() : { suggestions: [] })
      .then((data) => setQuickSuggestions(data.suggestions || []))
      .catch(() => setQuickSuggestions([]));
  }, [lang]);

  async function send(q) {
    if (!q.trim() || isSending) return;
    setIsSending(true);
    setMessages((m) => [...m, { from: 'me', text: q }]);
    setText('');
    try {
      const response = await fetch('/api/assistant/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, language: lang }),
      });
      if (!response.ok) throw new Error('Assistant database request failed.');
      const reply = await response.json();
      setMessages((m) => [...m, { from: 'bot', text: reply.answer || t('assistantDbError'), products: reply.products || [] }]);
    } catch {
      setMessages((m) => [...m, { from: 'bot', text: t('assistantDbError') }]);
    } finally {
      setIsSending(false);
    }
  }

  // question coming from the Home page
  useEffect(() => {
    const q = location.state?.q;
    if (q && !started.current) {
      started.current = true;
      send(q);
    }
  }, []);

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
            {m.products && <div className="suggest">{m.products.map(({ product, offer }) => {
              const market = storeById(offer.storeId, stores);
              return <div className="card" key={product.id}>
                <div className="row-between"><strong>{product.emoji} {product.name}</strong><b>{money(offer.price)}</b></div>
                <div className="muted small">{market?.name || ''}</div>
                <button className="btn primary block" onClick={() => addToCart(product.id, offer.storeId)}>{t('addToCart')}</button>
              </div>;
            })}</div>}
            {m.suggestions?.length > 0 && <div className="chips">{m.suggestions.map((suggestion) => <button key={suggestion} className="chip-btn" disabled={isSending} onClick={() => send(suggestion)}>{suggestion}</button>)}</div>}
          </div>
        ))}
      </div>
      <div className="chips">
        {(messages.at(-1)?.suggestions || quickSuggestions).map((suggestion) => (
          <button key={suggestion} className="chip-btn" disabled={isSending} onClick={() => send(suggestion)}>{suggestion}</button>
        ))}
      </div>
      <form className="hero-form light" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('examplePh')} />
        <button className="btn primary" type="submit" disabled={isSending}>{t('send')}</button>
      </form>
    </>
  );
}
