import { useEffect, useState } from 'react';
import { ArrowLeft, Megaphone, Send } from 'lucide-react';
import api from '../api.js';

export default function Broadcasts({ onBack }) {
  const [tags, setTags] = useState([]);
  const [history, setHistory] = useState([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tag, setTag] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function load() {
    const [tagResult, broadcastResult] = await Promise.all([api.get('/tags'), api.get('/broadcasts')]);
    setTags(tagResult.data.tags);
    setHistory(broadcastResult.data.broadcasts);
  }
  useEffect(() => { load().catch(() => setError('Could not load broadcast history.')); }, []);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await api.post('/broadcasts', { title, body, tag });
      setSuccess(`Broadcast finished: ${data.broadcast.recipients.length} contacts targeted.`);
      setTitle('');
      setBody('');
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Broadcast could not be sent.');
      if (requestError.response?.data?.broadcast) await load();
    } finally { setBusy(false); }
  }

  return (
    <main className="utility-page">
      <header className="utility-header"><button className="back-button" onClick={onBack}><ArrowLeft size={17} /> Back to inbox</button><div className="utility-title"><span className="utility-icon"><Megaphone size={20} /></span><div><h1>Broadcasts</h1><p>Send an update to a group of WhatsApp contacts.</p></div></div></header>
      <div className="utility-grid">
        <section className="utility-card broadcast-card"><p className="eyebrow">NEW BROADCAST</p><h2>Compose a message</h2><p className="card-subtitle">Messages are sent to each contact individually.</p>
          <form onSubmit={submit} className="form-stack">
            <label>Campaign name<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Holiday opening hours" required /></label>
            <label>Audience tag<select value={tag} onChange={(event) => setTag(event.target.value)}><option value="">All contacts</option>{tags.map((item) => <option key={item}>{item}</option>)}</select><small>Choosing a tag sends to contacts with that tag.</small></label>
            <label>Message<textarea rows="5" maxLength="4096" value={body} onChange={(event) => setBody(event.target.value)} placeholder="Write your WhatsApp message…" required /><small className="char-count">{body.length}/4096</small></label>
            {error && <div className="error-banner" role="alert">{error}</div>}{success && <div className="success-banner" role="status">{success}</div>}
            <button className="primary-button" disabled={busy || !title.trim() || !body.trim()}><Send size={15} />{busy ? 'Sending broadcast…' : 'Send broadcast'}</button>
          </form>
        </section>
        <section className="utility-card history-card"><div className="history-heading"><div><p className="eyebrow">RECENT ACTIVITY</p><h2>Broadcast history</h2></div><span>{history.length}</span></div>
          {history.length === 0 ? <div className="history-empty">Your sent broadcasts will appear here.</div> : <div className="history-list">{history.map((item) => {
            const sent = item.recipients.filter((recipient) => ['sent', 'mocked'].includes(recipient.status)).length;
            const failed = item.recipients.filter((recipient) => recipient.status === 'failed').length;
            return <article className="history-item" key={item._id}><div className="history-item-top"><strong>{item.title}</strong><span className={`status-label ${item.status}`}>{item.status}</span></div><p>{item.body}</p><footer><span>{item.tag || 'All contacts'}</span><span>{sent}/{item.recipients.length} sent{failed ? ` · ${failed} failed` : ''}</span><time>{new Date(item.createdAt).toLocaleDateString()}</time></footer></article>;
          })}</div>}
        </section>
      </div>
    </main>
  );
}
