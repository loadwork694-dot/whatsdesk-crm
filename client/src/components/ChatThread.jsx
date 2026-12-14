import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Check, ChevronDown, CornerDownLeft, Send, Smile } from 'lucide-react';
import api from '../api.js';

export default function ChatThread({ conversation, messages, onRefresh, onShowContact }) {
  const [body, setBody] = useState('');
  const [quickReplies, setQuickReplies] = useState([]);
  const [quickOpen, setQuickOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const messageAreaRef = useRef(null);
  const shouldAutoScrollRef = useRef(true);
  const previousConversationIdRef = useRef(null);
  const contact = conversation?.contact || {};
  const contactName = contact.name || contact.profileName || contact.waId || 'Conversation';

  useLayoutEffect(() => {
    const container = messageAreaRef.current;
    if (!container) return;

    const conversationChanged = previousConversationIdRef.current !== conversation?._id;
    if (conversationChanged) {
      previousConversationIdRef.current = conversation?._id;
      shouldAutoScrollRef.current = true;
    }

    if (shouldAutoScrollRef.current) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  }, [conversation?._id, messages]);
  useEffect(() => { api.get('/quick-replies').then(({ data }) => setQuickReplies(data.quickReplies)).catch(() => {}); }, []);

  async function send(event) {
    event.preventDefault();
    const message = body.trim();
    if (!message || sending || conversation?.status === 'closed') return;
    setSending(true);
    setError('');
    try {
      await api.post(`/messages/${conversation._id}`, { body: message });
      setBody('');
      onRefresh();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Message could not be sent.');
      onRefresh();
    } finally {
      setSending(false);
    }
  }

  if (!conversation) return <section className="thread-empty"><div className="empty-icon large">✳</div><h2>Your inbox, in sync</h2><p>Select a conversation to see the full thread and reply to your customer.</p></section>;

  return (
    <section className="chat-panel">
      <header className="chat-header">
        <span className="contact-avatar">{contactName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
        <div className="chat-header-copy"><strong>{contactName}</strong><span><i className="online-dot" /> WhatsApp · {contact.waId}</span></div>
        <div className={`status-label ${conversation.status}`}>{conversation.status}</div>
        <button className="icon-button mobile-info" aria-label="Contact details" onClick={onShowContact}><ChevronDown size={18} /></button>
      </header>
      <div
        className="message-area"
        ref={messageAreaRef}
        onScroll={(event) => {
          const container = event.currentTarget;
          shouldAutoScrollRef.current =
            container.scrollHeight - container.clientHeight - container.scrollTop <= 96;
        }}
      >
        <div className="thread-date"><span />Conversation started<span /></div>
        {messages.map((message) => (
          <div className={`message-row ${message.direction}`} key={message._id}>
            {message.direction === 'inbound' && <span className="message-avatar">{contactName[0]?.toUpperCase()}</span>}
            <article className={`message-bubble ${message.direction}`}>
              <p>{message.body}</p>
              <footer>{message.direction === 'outbound' && message.sentBy?.name && <span>{message.sentBy.name} · </span>}{new Date(message.timestamp || message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{message.direction === 'outbound' && <Check size={13} className="read-check" />}</footer>
            </article>
            {message.direction === 'inbound' ? <ArrowDownLeft size={13} className="direction-icon" /> : <ArrowUpRight size={13} className="direction-icon" />}
          </div>
        ))}
        {messages.length === 0 && <p className="no-messages">No messages in this conversation yet.</p>}
      </div>
      {conversation.status === 'closed' ? (
        <div className="closed-notice">This conversation is closed. Reopen it to send a reply.</div>
      ) : (
        <div className="composer-wrap">
          {error && <div className="inline-error" role="alert">{error}</div>}
          {quickOpen && <div className="quick-reply-menu">{quickReplies.length ? quickReplies.map((reply) => <button key={reply._id} onClick={() => { setBody((current) => current ? `${current} ${reply.body}` : reply.body); setQuickOpen(false); }}><span><strong>{reply.title}</strong><small>/{reply.shortcut}</small></span><span>{reply.body}</span></button>) : <p>No saved quick replies yet.</p>}</div>}
          <form onSubmit={send} className="message-composer">
            <textarea value={body} onChange={(event) => setBody(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(event); } }} placeholder="Write a reply… (Enter to send, Shift + Enter for a new line)" rows="2" />
            <div className="composer-toolbar">
              <div><button type="button" className={`toolbar-button ${quickOpen ? 'active' : ''}`} onClick={() => setQuickOpen(!quickOpen)}><CornerDownLeft size={16} /> Quick reply</button><button type="button" className="toolbar-icon" title="Emoji"><Smile size={17} /></button></div>
              <button className="send-button" disabled={!body.trim() || sending}><span>{sending ? 'Sending…' : 'Send reply'}</span><Send size={14} /></button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
