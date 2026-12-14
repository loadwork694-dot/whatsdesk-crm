import { useEffect, useState } from 'react';
import { ChevronDown, Plus, Trash2, UserRound } from 'lucide-react';
import api from '../api.js';

export default function ContactPanel({ conversation, agents, onUpdated, mobileOpen, onClose }) {
  const [note, setNote] = useState('');
  const [tag, setTag] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [deletingNoteId, setDeletingNoteId] = useState(null);
  const [notes, setNotes] = useState([]);
  const [error, setError] = useState('');
  const contact = conversation?.contact;

  useEffect(() => {
    setNote('');
    setTag('');
    setError('');
    setNotes(contact?.notes || []);
  }, [conversation?._id, contact?.notes]);
  if (!conversation || !contact) return <aside className="contact-panel"><div className="panel-empty"><UserRound size={23} /><span>Contact details appear here</span></div></aside>;

  async function assign(event) {
    try {
      await api.patch(`/conversations/${conversation._id}`, { assignedTo: event.target.value || null });
      onUpdated();
    } catch (requestError) { setError(requestError.response?.data?.message || 'Could not change assignment.'); }
  }
  async function addTag(event) {
    event.preventDefault();
    const tags = [...new Set([...(conversation.tags || []), tag.trim()].filter(Boolean))];
    if (!tag.trim()) return;
    try {
      await api.patch(`/conversations/${conversation._id}/contact`, { tags });
      setTag('');
      onUpdated();
    } catch (requestError) { setError(requestError.response?.data?.message || 'Could not add tag.'); }
  }
  async function removeTag(removed) {
    try {
      await api.patch(`/conversations/${conversation._id}/contact`, { tags: conversation.tags.filter((item) => item !== removed) });
      onUpdated();
    } catch (requestError) { setError(requestError.response?.data?.message || 'Could not remove tag.'); }
  }
  async function saveNote(event) {
    event.preventDefault();
    if (!note.trim()) return;
    setSavingNote(true);
    try {
      await api.post(`/conversations/${conversation._id}/notes`, { body: note });
      setNote('');
      onUpdated();
    } catch (requestError) { setError(requestError.response?.data?.message || 'Could not save note.'); }
    finally { setSavingNote(false); }
  }
  async function deleteNote(noteId) {
    if (!window.confirm('Delete this internal note for the whole team?')) return;
    const previousNotes = notes;
    setError('');
    setDeletingNoteId(noteId);
    setNotes((current) => current.filter((item) => item._id !== noteId));
    try {
      await api.delete(`/conversations/${conversation._id}/notes/${noteId}`);
      onUpdated();
    } catch (requestError) {
      setNotes(previousNotes);
      setError(requestError.response?.data?.message || 'Could not delete the note.');
    } finally {
      setDeletingNoteId(null);
    }
  }

  return (
    <aside className={`contact-panel ${mobileOpen ? 'mobile-open' : ''}`}>
      <div className="panel-heading"><div><p className="eyebrow">CUSTOMER PROFILE</p><h2>Contact</h2></div><button className="icon-button" onClick={onClose} aria-label="Close contact details"><ChevronDown size={18} /></button></div>
      <div className="profile-card"><span className="profile-avatar">{(contact.name || contact.profileName || '?')[0].toUpperCase()}</span><strong>{contact.name || contact.profileName || 'WhatsApp contact'}</strong><span>{contact.waId}</span><span className="profile-caption">WhatsApp contact</span></div>
      <div className="panel-section">
        <div className="section-title"><strong>Assigned to</strong><span className="field-chevron">⌄</span></div>
        <select className="assigned-select" value={conversation.assignedTo?._id || ''} onChange={assign}>
          <option value="">Unassigned</option>{agents.map((agent) => <option key={agent._id} value={agent._id}>{agent.name}{agent.role === 'admin' ? ' · Admin' : ''}</option>)}
        </select>
      </div>
      <div className="panel-section">
        <div className="section-title"><strong>Tags</strong><span className="muted-count">{conversation.tags?.length || 0}</span></div>
        <div className="contact-tags">{conversation.tags?.map((item) => <button key={item} className="tag-chip removable" title="Remove tag" onClick={() => removeTag(item)}>{item}<span>×</span></button>)}</div>
        <form className="tag-entry" onSubmit={addTag}><input value={tag} onChange={(event) => setTag(event.target.value)} placeholder="Add a tag" /><button aria-label="Add tag"><Plus size={15} /></button></form>
      </div>
      <div className="panel-section notes-section">
        <div className="section-title"><strong>Internal notes</strong><span className="private-label">TEAM ONLY</span></div>
        <form onSubmit={saveNote} className="note-entry"><textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add context for your team…" rows="3" /><button className="primary-button" disabled={!note.trim() || savingNote}>{savingNote ? 'Saving…' : 'Add note'}</button></form>
        <div className="notes-list">{notes.slice().reverse().map((item, index) => <article className="note-card" key={item._id || index}><p>{item.body}</p><div className="note-card-footer"><small>{item.author?.name || 'Team member'} · {new Date(item.createdAt).toLocaleDateString()}</small><button type="button" className="note-delete-button" aria-label="Delete internal note" title="Delete note" disabled={deletingNoteId !== null} onClick={() => deleteNote(item._id)}><Trash2 size={13} /></button></div></article>)}</div>
      </div>
      {error && <p className="inline-error panel-error">{error}</p>}
    </aside>
  );
}
