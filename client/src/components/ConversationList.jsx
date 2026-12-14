import { Search } from 'lucide-react';

function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '?';
}

export default function ConversationList({ conversations, selectedId, onSelect, filter, setFilter, search, setSearch, tags, user }) {
  const visible = conversations.filter((conversation) => {
    const contact = conversation.contact || {};
    return `${contact.name} ${contact.profileName} ${contact.waId} ${conversation.lastMessage}`.toLowerCase().includes(search.toLowerCase());
  });
  return (
    <section className="conversation-sidebar">
      <div className="list-heading"><div><p className="eyebrow">WORKSPACE</p><h1>Inbox</h1></div><span className="count-pill">{visible.length}</span></div>
      <label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations" /></label>
      <div className="filter-row">
        <select value={filter.status} onChange={(event) => setFilter({ ...filter, status: event.target.value })} aria-label="Filter by status">
          <option value="">All statuses</option><option value="open">Open</option><option value="pending">Pending</option><option value="closed">Closed</option>
        </select>
        <select value={filter.tag} onChange={(event) => setFilter({ ...filter, tag: event.target.value })} aria-label="Filter by tag">
          <option value="">All tags</option>{tags.map((tag) => <option key={tag}>{tag}</option>)}
        </select>
      </div>
      <button className={`mine-toggle ${filter.mine ? 'active' : ''}`} onClick={() => setFilter({ ...filter, mine: !filter.mine })}>
        <span className="mine-avatar">{initials(user.name)}</span> Assigned to me
        <span className={`toggle-track ${filter.mine ? 'on' : ''}`}><span /></span>
      </button>
      <div className="conversation-items">
        {visible.length === 0 && <div className="empty-list"><div className="empty-icon">☀</div><strong>All caught up</strong><span>New conversations will show up here.</span></div>}
        {visible.map((conversation) => {
          const contact = conversation.contact || {};
          const name = contact.name || contact.profileName || contact.waId || 'Unknown contact';
          return (
            <button key={conversation._id} onClick={() => onSelect(conversation._id)} className={`conversation-item ${selectedId === conversation._id ? 'selected' : ''}`}>
              <span className="contact-avatar">{initials(name)}</span>
              <span className="conversation-copy">
                <span className="conversation-title"><strong>{name}</strong><time>{conversation.lastMessageAt ? new Date(conversation.lastMessageAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''}</time></span>
                <span className="conversation-preview">{conversation.lastMessage || 'No messages yet'}</span>
                <span className="conversation-meta">{conversation.tags?.slice(0, 2).map((tag) => <span className="tag-chip" key={tag}>{tag}</span>)}{conversation.assignedTo && <span className="assignee-label">{conversation.assignedTo.name}</span>}</span>
              </span>
              {conversation.unreadCount > 0 && <span className="unread-dot">{conversation.unreadCount}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
