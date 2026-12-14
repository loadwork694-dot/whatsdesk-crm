import AssignmentRule from '../models/AssignmentRule.js';
import Conversation from '../models/Conversation.js';
import Tag from '../models/Tag.js';
import User from '../models/User.js';

const defaults = [
  { words: ['price', 'buy', 'order'], tag: 'Sales' },
  { words: ['issue', 'help', 'refund'], tag: 'Support' }
];

export async function routeInboundMessage(body, { assignFallback = true } = {}) {
  const text = String(body || '').toLocaleLowerCase();
  const rules = await AssignmentRule.find({ enabled: true }).sort({ createdAt: 1 }).populate('assignee', '_id active');
  for (const rule of rules) {
    const keyword = rule.keyword.trim().toLocaleLowerCase();
    if (!keyword || !text.includes(keyword)) continue;
    const tag = await resolveTagName(rule.tag);
    const assignee = rule.assignee?.active ? rule.assignee._id : await findLeastBusyAgent();
    console.info('[WhatsDesk routing] Assignment rule matched', {
      keyword,
      tag: tag || '(none)',
      assignee: assignee ? String(assignee) : '(unassigned)'
    });
    return {
      matched: true,
      keyword,
      tag,
      assignee
    };
  }
  console.info(`[WhatsDesk routing] No custom assignment rule matched (${rules.length} enabled rules checked); checking built-in keyword rules.`);
  for (const group of defaults) {
    if (group.words.some((word) => text.includes(word))) {
      const assignee = await findLeastBusyAgent();
      console.info(`[WhatsDesk routing] Built-in ${group.tag} rule matched; assignee: ${assignee ? String(assignee) : '(unassigned)'}.`);
      return { matched: true, keyword: group.words.find((word) => text.includes(word)), tag: group.tag, assignee };
    }
  }
  const assignee = assignFallback ? await findLeastBusyAgent() : null;
  console.info(assignFallback
    ? `[WhatsDesk routing] No keyword rule matched; new conversations use least-busy fallback: ${assignee ? String(assignee) : '(unassigned)'}.`
    : '[WhatsDesk routing] No keyword rule matched; existing conversation assignment is unchanged.');
  return { matched: false, keyword: '', tag: '', assignee };
}

async function resolveTagName(tag) {
  const name = typeof tag === 'string' ? tag.trim() : '';
  if (!name) return '';
  const managedTag = await Tag.findOne({ key: name.toLocaleLowerCase() }).select('name');
  return managedTag?.name || name;
}

export function addTagIfMissing(tags, tag) {
  const name = typeof tag === 'string' ? tag.trim() : '';
  if (!name || tags.some((existing) => String(existing).toLocaleLowerCase() === name.toLocaleLowerCase())) {
    return false;
  }
  tags.push(name);
  return true;
}

async function findLeastBusyAgent() {
  const agents = await User.find({ role: 'agent', active: true }).sort({ createdAt: 1 }).select('_id');
  if (!agents.length) return null;
  const counts = await Conversation.aggregate([
    { $match: { assignedTo: { $in: agents.map((agent) => agent._id) }, status: { $in: ['open', 'pending'] } } },
    { $group: { _id: '$assignedTo', count: { $sum: 1 } } }
  ]);
  const workload = new Map(counts.map((item) => [String(item._id), item.count]));
  return agents.reduce((leastBusy, agent) =>
    (workload.get(String(agent._id)) || 0) < (workload.get(String(leastBusy._id)) || 0) ? agent : leastBusy
  )._id;
}
