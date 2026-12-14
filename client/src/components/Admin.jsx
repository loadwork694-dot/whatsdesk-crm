import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Settings2, Shield, Trash2, Users, X } from 'lucide-react';
import api from '../api.js';

export default function Admin({ onBack, user }) {
  const [agents, setAgents] = useState([]);
  const [rules, setRules] = useState([]);
  const [tags, setTags] = useState([]);
  const [quickReplies, setQuickReplies] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'agent' });
  const [ruleForm, setRuleForm] = useState({ keyword: '', tag: '', assignee: '' });
  const [tagName, setTagName] = useState('');
  const [replyForm, setReplyForm] = useState({ title: '', shortcut: '', body: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    const [agentResult, ruleResult, tagResult, replyResult] = await Promise.all([
      api.get('/auth/agents'), api.get('/assignments'), api.get('/tags'), api.get('/quick-replies')
    ]);
    setAgents(agentResult.data.agents);
    setRules(ruleResult.data.rules);
    setTags(tagResult.data.managedTags);
    setQuickReplies(replyResult.data.quickReplies);
  }
  useEffect(() => { load().catch((requestError) => setError(requestError.response?.data?.message || 'Could not load team settings.')); }, []);

  async function addAgent(event) {
    event.preventDefault();
    setError(''); setNotice('');
    try {
      await api.post('/auth/agents', form);
      setForm({ name: '', email: '', password: '', role: 'agent' });
      setNotice('Team member added.');
      await load();
    } catch (requestError) { setError(requestError.response?.data?.message || 'Could not add team member.'); }
  }
  async function toggleAgent(agent) {
    setError('');
    try { await api.patch(`/auth/agents/${agent._id}`, { active: !agent.active }); await load(); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Could not update team member.'); }
  }
  async function addRule(event) {
    event.preventDefault();
    setError(''); setNotice('');
    try {
      await api.post('/assignments', {
        ...ruleForm,
        assignee: ruleForm.assignee || null
      });
      setRuleForm({ keyword: '', tag: '', assignee: '' });
      setNotice('Routing rule created.');
      await load();
    } catch (requestError) { setError(requestError.response?.data?.message || 'Could not add routing rule.'); }
  }
  async function toggleRule(rule) {
    try { await api.patch(`/assignments/${rule._id}`, { enabled: !rule.enabled }); await load(); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Could not update routing rule.'); }
  }
  async function deleteRule(rule) {
    try { await api.delete(`/assignments/${rule._id}`); await load(); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Could not remove routing rule.'); }
  }
  async function addTag(event) {
    event.preventDefault();
    setError(''); setNotice('');
    try {
      await api.post('/tags', { name: tagName });
      setTagName('');
      setNotice('Tag created.');
      await load();
    } catch (requestError) { setError(requestError.response?.data?.message || 'Could not create tag.'); }
  }
  async function deleteTag(tag) {
    if (!window.confirm(`Remove "${tag.name}" from all contacts and conversations?`)) return;
    setError('');
    try { await api.delete(`/tags/${tag._id}`); await load(); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Could not remove tag.'); }
  }
  async function addQuickReply(event) {
    event.preventDefault();
    setError(''); setNotice('');
    try {
      await api.post('/quick-replies', replyForm);
      setReplyForm({ title: '', shortcut: '', body: '' });
      setNotice('Quick reply created.');
      await load();
    } catch (requestError) { setError(requestError.response?.data?.message || 'Could not create quick reply.'); }
  }
  async function deleteQuickReply(reply) {
    setError('');
    try { await api.delete(`/quick-replies/${reply._id}`); await load(); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Could not remove quick reply.'); }
  }

  return (
    <main className="utility-page">
      <header className="utility-header"><button className="back-button" onClick={onBack}><ArrowLeft size={17} /> Back to inbox</button><div className="utility-title"><span className="utility-icon"><Settings2 size={20} /></span><div><h1>Team settings</h1><p>Manage your people and incoming conversation routing.</p></div></div></header>
      {error && <div className="error-banner settings-alert">{error}</div>}{notice && <div className="success-banner settings-alert">{notice}</div>}
      <div className="utility-grid settings-grid">
        <section className="utility-card"><div className="history-heading"><div><p className="eyebrow">YOUR TEAM</p><h2><Users size={18} /> Team members</h2></div><span>{agents.length}</span></div>
          <div className="agent-list">{agents.map((agent) => <article className="agent-row" key={agent._id}><span className="agent-avatar">{agent.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><div className="agent-details"><strong>{agent.name}{agent._id === user.id ? ' (you)' : ''}</strong><span>{agent.email}</span></div><span className={`role-pill ${agent.role}`}>{agent.role === 'admin' ? <Shield size={12} /> : null}{agent.role}</span>{agent._id !== user.id && <button className={`text-button ${agent.active ? 'deactivate' : ''}`} onClick={() => toggleAgent(agent)}>{agent.active ? 'Deactivate' : 'Reactivate'}</button>}</article>)}</div>
          <form className="admin-form" onSubmit={addAgent}><h3>Add a team member</h3><div className="inline-form-fields"><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Full name" required /><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="Email address" required /></div><div className="inline-form-fields"><input type="password" minLength="8" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Temporary password (8+ chars)" required /><select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value="agent">Support agent</option><option value="admin">Admin</option></select></div><button className="primary-button"><Plus size={15} /> Add team member</button></form>
        </section>
        <section className="utility-card"><p className="eyebrow">SMART ROUTING</p><h2>Assignment rules</h2><p className="card-subtitle">Match keywords in new messages to tags and agents. First matching rule wins.</p>
          <form className="admin-form rule-form" onSubmit={addRule}><label>Message keyword<input value={ruleForm.keyword} onChange={(event) => setRuleForm({ ...ruleForm, keyword: event.target.value })} placeholder="e.g. shipping" required /></label><label>Apply tag<input value={ruleForm.tag} onChange={(event) => setRuleForm({ ...ruleForm, tag: event.target.value })} placeholder="e.g. Orders" /></label><label>Assign to<select value={ruleForm.assignee} onChange={(event) => setRuleForm({ ...ruleForm, assignee: event.target.value })}><option value="">Automatic / unassigned</option>{agents.filter((agent) => agent.active).map((agent) => <option key={agent._id} value={agent._id}>{agent.name}</option>)}</select></label><button className="primary-button"><Plus size={15} /> Add routing rule</button></form>
          <div className="rule-list">{rules.length === 0 && <p className="history-empty">No custom rules yet. Built-in rules categorize sales and support keywords.</p>}{rules.map((rule) => <article className={`rule-row ${rule.enabled ? '' : 'disabled'}`} key={rule._id}><span className="keyword-pill">{rule.keyword}</span><span className="tag-chip">{rule.tag || 'No tag'}</span><span className="rule-assignee">{rule.assignee?.name || 'Auto-assign'}</span><button className={`rule-toggle ${rule.enabled ? 'enabled' : ''}`} onClick={() => toggleRule(rule)} aria-label={rule.enabled ? 'Disable rule' : 'Enable rule'}><span /></button><button className="icon-button delete-rule" onClick={() => deleteRule(rule)} title="Delete rule"><Trash2 size={15} /></button></article>)}</div>
          <div className="admin-subsection">
            <p className="eyebrow">CONTACT LABELS</p><h3>Manage tags</h3>
            <form className="tag-entry admin-tag-entry" onSubmit={addTag}><input value={tagName} onChange={(event) => setTagName(event.target.value)} placeholder="Create a tag" maxLength="40" required /><button aria-label="Create tag"><Plus size={15} /></button></form>
            <div className="managed-tag-list">{tags.map((tag) => <span className="managed-tag" key={tag._id}>{tag.name}<button type="button" aria-label={`Remove ${tag.name}`} onClick={() => deleteTag(tag)}><X size={12} /></button></span>)}</div>
          </div>
          <div className="admin-subsection">
            <p className="eyebrow">TEAM LIBRARY</p><h3>Quick replies</h3>
            <form className="admin-form quick-reply-form" onSubmit={addQuickReply}>
              <input value={replyForm.title} onChange={(event) => setReplyForm({ ...replyForm, title: event.target.value })} placeholder="Reply title" required />
              <input value={replyForm.shortcut} onChange={(event) => setReplyForm({ ...replyForm, shortcut: event.target.value })} placeholder="Shortcut (e.g. welcome)" required />
              <textarea value={replyForm.body} onChange={(event) => setReplyForm({ ...replyForm, body: event.target.value })} placeholder="Reply text" rows="3" required />
              <button className="primary-button"><Plus size={15} /> Save quick reply</button>
            </form>
            <div className="managed-reply-list">{quickReplies.map((reply) => <article className="managed-reply" key={reply._id}><div><strong>{reply.title}</strong><small>/{reply.shortcut}</small><p>{reply.body}</p></div><button className="icon-button" aria-label={`Remove ${reply.title}`} onClick={() => deleteQuickReply(reply)}><Trash2 size={14} /></button></article>)}</div>
          </div>
        </section>
      </div>
    </main>
  );
}
