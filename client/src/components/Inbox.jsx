import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { Inbox as InboxIcon, LogOut, Megaphone, MessageCircle, Settings2, Users } from 'lucide-react';
import { io } from 'socket.io-client';
import api from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import ConversationList from './ConversationList.jsx';
import ChatThread from './ChatThread.jsx';
import ContactPanel from './ContactPanel.jsx';
import Broadcasts from './Broadcasts.jsx';
import Admin from './Admin.jsx';

function matchesInboxFilter(conversation, filter, userId) {
  if (filter.status && conversation.status !== filter.status) return false;
  if (filter.tag && !conversation.tags?.includes(filter.tag)) return false;
  if (filter.mine) {
    const assignedTo = conversation.assignedTo;
    const assignedId = assignedTo && typeof assignedTo === 'object' ? assignedTo._id : assignedTo;
    if (String(assignedId || '') !== String(userId)) return false;
  }
  return true;
}

function upsertConversation(conversations, conversation, filter, userId) {
  const id = String(conversation?._id || conversation?.id || '');
  if (!id) return conversations;
  if (!matchesInboxFilter(conversation, filter, userId)) {
    return conversations.filter((item) => String(item._id) !== id);
  }
  return [conversation, ...conversations.filter((item) => String(item._id) !== id)]
    .sort((a, b) => new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0))
    .slice(0, 150);
}

export default function Inbox() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [agents, setAgents] = useState([]);
  const [tags, setTags] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState({ status: '', tag: '', mine: false });
  const [mobileListOpen, setMobileListOpen] = useState(true);
  const [mobileContactOpen, setMobileContactOpen] = useState(false);
  const [loadError, setLoadError] = useState('');

  const selectedIdRef = useRef(selectedId);
  const filterRef = useRef(filter);
  const userIdRef = useRef(user.id);
  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);
  filterRef.current = filter;
  userIdRef.current = user.id;

  const loadConversations = useCallback(async () => {
    const params = {};
    if (filter.status) params.status = filter.status;
    if (filter.tag) params.tag = filter.tag;
    if (filter.mine) params.mine = true;
    const { data } = await api.get('/conversations', { params });
    setConversations(data.conversations);
    setLoadError('');
  }, [filter]);

  const loadConversation = useCallback(async (id) => {
    if (!id) {
      setSelected(null);
      return;
    }
    try {
      const { data } = await api.get(`/conversations/${id}`);
      setSelected({ ...data.conversation, messages: data.messages });
    } catch (error) {
      setLoadError(error.response?.data?.message || 'Could not load this conversation.');
    }
  }, []);

  const refreshSelected = useCallback(() => {
    loadConversations().catch((error) =>
      setLoadError(error.response?.data?.message || 'Could not refresh inbox.')
    );
    if (selectedIdRef.current) loadConversation(selectedIdRef.current);
  }, [loadConversation, loadConversations]);

  useEffect(() => {
    loadConversations().catch((error) =>
      setLoadError(error.response?.data?.message || 'Could not load inbox.')
    );
    api.get('/tags').then(({ data }) => setTags(data.tags)).catch(() => {});
    api.get('/auth/agents').then(({ data }) => setAgents(data.agents)).catch(() => {
      if (user.role !== 'admin') {
        setAgents([{ _id: user.id, name: user.name, role: user.role }]);
      }
    });
  }, [loadConversations, user]);

  useEffect(() => {
    if (selectedId) loadConversation(selectedId);
  }, [selectedId, loadConversation]);

  useEffect(() => {
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    const socket = io(socketUrl, {
      auth: { token: localStorage.getItem('whatsdesk-token') },
      transports: ['websocket', 'polling']
    });

    socket.on('new_message', (event) => {
      const incomingConvId = String(event.conversationId || '');
      const activeConvId = String(selectedIdRef.current || '');

      setConversations((current) => {
        const existing = current.find((item) => String(item._id) === incomingConvId);
        if (!existing) return current;
        return upsertConversation(current, {
          ...existing,
          lastMessage: event.message.body,
          lastMessageAt: event.message.timestamp
        }, filterRef.current, userIdRef.current);
      });

      if (activeConvId && incomingConvId === activeConvId) {
        setSelected((current) => {
          if (!current) return current;
          const messages = current.messages || [];
          const exists = messages.some((message) => String(message._id) === String(event.message._id));
          if (exists) return current;
          return {
            ...current,
            messages: [...messages, event.message].sort(
              (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
            )
          };
        });
      }
    });

    socket.on('conversation_updated', (conversation) => {
      const conversationId = String(conversation?._id || conversation?.id || '');
      if (!conversationId) return;
      setConversations((current) =>
        upsertConversation(current, conversation, filterRef.current, userIdRef.current)
      );
      if (conversationId === String(selectedIdRef.current || '')) {
        setSelected((current) =>
          current
            ? { ...conversation, messages: current.messages || [] }
            : current
        );
      }
    });

    socket.on('message_status_updated', ({ conversationId, message }) => {
      if (String(conversationId) !== String(selectedIdRef.current)) return;
      setSelected((current) =>
        current
          ? {
              ...current,
              messages: (current.messages || []).map((item) =>
                String(item._id) === String(message._id)
                  ? { ...item, status: message.status, error: message.error }
                  : item
              )
            }
          : current
      );
    });

    socket.on('connect_error', (error) => {
      if (error.message !== 'Authentication required') {
        setLoadError(`Live updates unavailable: ${error.message}`);
      }
    });

    return () => {
      socket.off('new_message');
      socket.off('conversation_updated');
      socket.off('message_status_updated');
      socket.off('connect_error');
      socket.disconnect();
    };
  }, []);

  async function changeStatus(status) {
    try {
      await api.patch(`/conversations/${selectedId}`, { status });
      refreshSelected();
    } catch (error) {
      setLoadError(error.response?.data?.message || 'Could not update conversation status.');
    }
  }

  return (
    <div className="app-shell">
      <aside className="app-rail">
        <div className="rail-brand">
          <span className="brand-mark">
            <MessageCircle size={21} />
          </span>
        </div>
        <div className="rail-nav">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `rail-link ${isActive ? 'active' : ''}`}
            title="Inbox"
          >
            <InboxIcon size={20} />
            <span>Inbox</span>
          </NavLink>
          <NavLink
            to="/broadcasts"
            className={({ isActive }) => `rail-link ${isActive ? 'active' : ''}`}
            title="Broadcasts"
          >
            <Megaphone size={19} />
            <span>Broadcasts</span>
          </NavLink>
          {user.role === 'admin' && (
            <NavLink
              to="/settings"
              className={({ isActive }) => `rail-link ${isActive ? 'active' : ''}`}
              title="Team settings"
            >
              <Users size={19} />
              <span>Team</span>
            </NavLink>
          )}
        </div>
        <div className="rail-bottom">
          <span
            className="rail-user-avatar"
            title={`${user.name} · ${user.role}`}
          >
            {user.name
              .split(/\s+/)
              .map((part) => part[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </span>
          <button className="rail-logout" onClick={logout} title="Sign out">
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <Routes>
        <Route
          path="/"
          element={
            <div className="inbox-layout">
              <div className={`list-column ${mobileListOpen ? 'mobile-open' : ''}`}>
                <ConversationList
                  conversations={conversations}
                  selectedId={selectedId}
                  onSelect={(id) => {
                    setSelectedId(id);
                    setMobileListOpen(false);
                  }}
                  filter={filter}
                  setFilter={setFilter}
                  search={search}
                  setSearch={setSearch}
                  tags={tags}
                  user={user}
                />
              </div>
              <main className={`thread-column ${!mobileListOpen ? 'mobile-visible' : ''}`}>
                {loadError && (
                  <div className="load-error" role="alert">
                    {loadError}
                    <button onClick={() => setLoadError('')}>×</button>
                  </div>
                )}
                <div className="thread-status-actions">
                  {selected && (
                    <div className="status-actions">
                      <span>Mark as</span>
                      {selected.status !== 'open' && (
                        <button onClick={() => changeStatus('open')}>Open</button>
                      )}
                      {selected.status !== 'pending' && (
                        <button onClick={() => changeStatus('pending')}>Pending</button>
                      )}
                      {selected.status !== 'closed' && (
                        <button onClick={() => changeStatus('closed')}>Close</button>
                      )}
                    </div>
                  )}
                  <button className="mobile-back" onClick={() => setMobileListOpen(true)}>
                    ← Conversations
                  </button>
                </div>
                <ChatThread
                  conversation={selected}
                  messages={selected?.messages || []}
                  onRefresh={refreshSelected}
                  onShowContact={() => setMobileContactOpen(true)}
                />
              </main>
              <ContactPanel
                conversation={selected}
                agents={agents}
                onUpdated={refreshSelected}
                mobileOpen={mobileContactOpen}
                onClose={() => setMobileContactOpen(false)}
              />
            </div>
          }
        />
        <Route path="/broadcasts" element={<Broadcasts onBack={() => navigate('/')} />} />
        <Route
          path="/settings"
          element={
            user.role === 'admin' ? (
              <Admin onBack={() => navigate('/')} user={user} />
            ) : (
              <div className="access-denied">
                <Settings2 />
                <h2>Admin access required</h2>
                <button className="primary-button" onClick={() => navigate('/')}>
                  Back to inbox
                </button>
              </div>
            )
          }
        />
        <Route
          path="*"
          element={
            <div className="access-denied">
              <h2>Page not found</h2>
              <button className="primary-button" onClick={() => navigate('/')}>
                Back to inbox
              </button>
            </div>
          }
        />
      </Routes>
    </div>
  );
}