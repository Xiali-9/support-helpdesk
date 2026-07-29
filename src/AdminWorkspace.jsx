import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from './supabase';
import {
  Inbox, Clock, CheckCircle, AlertCircle, X, Send,
  ChevronDown, LogOut, RefreshCw, User, Globe, Tag, Filter
} from 'lucide-react';

const STATUS_CONFIG = {
  open:           { label: 'Open',            color: 'text-blue-700 bg-blue-50',     dot: 'bg-blue-500' },
  in_progress:    { label: 'In progress',     color: 'text-amber-700 bg-amber-50',   dot: 'bg-amber-500' },
  waiting_client: { label: 'Waiting client',  color: 'text-purple-700 bg-purple-50', dot: 'bg-purple-500' },
  resolved:       { label: 'Resolved',        color: 'text-emerald-700 bg-emerald-50', dot: 'bg-emerald-500' },
  closed:         { label: 'Closed',          color: 'text-stone-600 bg-stone-100',  dot: 'bg-stone-400' },
};

const PRIORITY_CONFIG = {
  low:      { label: 'Low',      color: 'text-stone-500' },
  normal:   { label: 'Normal',   color: 'text-blue-600' },
  high:     { label: 'High',     color: 'text-amber-600 font-semibold' },
  critical: { label: 'Critical', color: 'text-red-600 font-bold' },
};

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function fmtDateFull(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function timeAgo(d) {
  if (!d) return '';
  const diff = Date.now() - new Date(d).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function AdminWorkspace({ session }) {
  const [tickets, setTickets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selected, setSelected] = useState(null);
  const [replies, setReplies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyMsg, setReplyMsg] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [sending, setSending] = useState(false);
  const [statusFilter, setStatusFilter] = useState('open');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [newStatus, setNewStatus] = useState('');

  const fetchTickets = useCallback(async () => {
    let q = supabase.from('support_tickets').select('*, support_categories(name)').order('updated_at', { ascending: false });
    if (statusFilter !== 'all') q = q.eq('status', statusFilter);
    if (priorityFilter !== 'all') q = q.eq('priority', priorityFilter);
    const { data } = await q;
    setTickets(data || []);
    setLoading(false);
  }, [statusFilter, priorityFilter]);

  useEffect(() => {
    fetchTickets();
    supabase.from('support_categories').select('*').eq('is_active', true).order('sort_order').then(({ data }) => setCategories(data || []));

    const channel = supabase.channel('support-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, fetchTickets)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_replies' }, () => {
        if (selected) fetchReplies(selected.id);
      })
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [fetchTickets]);

  useEffect(() => { fetchTickets(); }, [statusFilter, priorityFilter]);

  const fetchReplies = async (ticketId) => {
    const { data } = await supabase.from('support_replies').select('*').eq('ticket_id', ticketId).order('created_at');
    setReplies(data || []);
  };

  const selectTicket = (ticket) => {
    setSelected(ticket);
    setNewStatus(ticket.status);
    setReplyMsg('');
    setIsInternal(false);
    fetchReplies(ticket.id);
  };

  const sendReply = async () => {
    if (!replyMsg.trim() || !selected) return;
    setSending(true);
    try {
      await supabase.functions.invoke('send-ticket-reply', {
        body: {
          ticket_id: selected.id,
          message: replyMsg.trim(),
          is_internal_note: isInternal,
          new_status: newStatus !== selected.status ? newStatus : undefined,
        },
      });
      setReplyMsg('');
      fetchReplies(selected.id);
      fetchTickets();
      // Refresh selected ticket
      const { data } = await supabase.from('support_tickets').select('*, support_categories(name)').eq('id', selected.id).single();
      if (data) { setSelected(data); setNewStatus(data.status); }
    } catch (e) {
      alert(e.message);
    } finally {
      setSending(false);
    }
  };

  const updateStatus = async (status) => {
    await supabase.from('support_tickets').update({ status }).eq('id', selected.id);
    const { data } = await supabase.from('support_tickets').select('*, support_categories(name)').eq('id', selected.id).single();
    if (data) { setSelected(data); setNewStatus(data.status); }
    fetchTickets();
  };

  // Count by status for sidebar badges
  const counts = tickets.reduce((acc, t) => { acc[t.status] = (acc[t.status] || 0) + 1; return acc; }, {});
  const criticalCount = tickets.filter(t => t.priority === 'critical' && t.status !== 'closed').length;

  return (
    <div className="flex h-screen bg-[#F6F7F9] overflow-hidden">
      {/* Left sidebar */}
      <div className="w-64 bg-[#0A1B33] flex flex-col flex-shrink-0">
        <div className="px-5 py-5 border-b border-[#1A3A5C]">
          <div className="text-white font-bold text-base">IT Support</div>
          <div className="text-[#8A9DC0] text-xs mt-0.5">{session.user.email}</div>
        </div>

        {criticalCount > 0 && (
          <div className="mx-3 mt-3 bg-red-900 border border-red-700 px-3 py-2 flex items-center gap-2">
            <AlertCircle size={13} className="text-red-400 flex-shrink-0" />
            <span className="text-red-300 text-xs font-medium">{criticalCount} critical ticket{criticalCount > 1 ? 's' : ''}</span>
          </div>
        )}

        <nav className="flex-1 px-3 py-4 space-y-1">
          {[
            { key: 'open', label: 'Open', icon: Inbox },
            { key: 'in_progress', label: 'In progress', icon: Clock },
            { key: 'waiting_client', label: 'Waiting client', icon: User },
            { key: 'resolved', label: 'Resolved', icon: CheckCircle },
            { key: 'all', label: 'All tickets', icon: Filter },
            { key: 'closed', label: 'Closed', icon: X },
          ].map(({ key, label, icon: Icon }) => (
            <button key={key} onClick={() => { setStatusFilter(key); setSelected(null); }}
              className={`w-full flex items-center justify-between px-3 py-2 text-sm transition-colors ${statusFilter === key ? 'bg-[#1A3A5C] text-white' : 'text-[#8A9DC0] hover:text-white hover:bg-[#0D2440]'}`}>
              <div className="flex items-center gap-2.5">
                <Icon size={14} />
                {label}
              </div>
              {counts[key] > 0 && <span className="text-xs bg-[#0A1B33] text-[#8A9DC0] px-1.5 py-0.5">{counts[key]}</span>}
            </button>
          ))}
        </nav>

        <div className="px-3 py-3 border-t border-[#1A3A5C]">
          <button onClick={() => supabase.auth.signOut()}
            className="w-full flex items-center gap-2 px-3 py-2 text-[#8A9DC0] hover:text-white text-sm transition-colors">
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </div>

      {/* Ticket list */}
      <div className="w-80 border-r border-[#E2E8F0] bg-white flex flex-col flex-shrink-0">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
          <div className="text-sm font-bold text-[#0A1B33] capitalize">{statusFilter === 'all' ? 'All tickets' : statusFilter.replace('_', ' ')}</div>
          <div className="flex items-center gap-2">
            <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)}
              className="text-xs border border-[#E2E8F0] px-2 py-1 bg-white text-[#8A9DC0] focus:outline-none">
              <option value="all">All priorities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="normal">Normal</option>
              <option value="low">Low</option>
            </select>
            <button onClick={fetchTickets} className="text-[#8A9DC0] hover:text-[#0A1B33]"><RefreshCw size={13} /></button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center h-32 text-[#8A9DC0] text-sm">Loading…</div>
          ) : tickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-[#8A9DC0] text-sm">
              <Inbox size={24} className="mb-2 opacity-40" />
              No tickets in this view
            </div>
          ) : (
            tickets.map(ticket => {
              const st = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.open;
              const pr = PRIORITY_CONFIG[ticket.priority] || PRIORITY_CONFIG.normal;
              const isSelected = selected?.id === ticket.id;
              return (
                <button key={ticket.id} onClick={() => selectTicket(ticket)}
                  className={`w-full text-left px-4 py-3.5 border-b border-[#F6F7F9] transition-colors ${isSelected ? 'bg-[#EEF2FF]' : 'hover:bg-[#F6F7F9]'}`}>
                  <div className="flex items-start justify-between mb-1">
                    <div className="font-mono text-xs text-[#8A9DC0]">{ticket.reference}</div>
                    <div className={`text-xs ${pr.color}`}>{pr.label}</div>
                  </div>
                  <div className="font-medium text-[#0A1B33] text-sm mb-1 truncate">{ticket.subject}</div>
                  <div className="text-xs text-[#8A9DC0] mb-2 truncate">{ticket.client_name} · {ticket.client_company || 'No company'}</div>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs px-2 py-0.5 ${st.color}`}>{st.label}</span>
                    <span className="text-xs text-[#8A9DC0]">{timeAgo(ticket.updated_at)}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Ticket detail */}
      {selected ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Ticket header */}
          <div className="bg-white border-b border-[#E2E8F0] px-6 py-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <span className="font-mono text-sm text-[#8A9DC0]">{selected.reference}</span>
                  <span className={`text-xs px-2 py-0.5 ${STATUS_CONFIG[selected.status]?.color}`}>{STATUS_CONFIG[selected.status]?.label}</span>
                  <span className={`text-xs ${PRIORITY_CONFIG[selected.priority]?.color}`}>{PRIORITY_CONFIG[selected.priority]?.label} priority</span>
                </div>
                <h1 className="font-bold text-[#0A1B33] text-lg">{selected.subject}</h1>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                  k !== selected.status && (
                    <button key={k} onClick={() => updateStatus(k)}
                      className={`text-xs px-2.5 py-1.5 border hover:opacity-80 transition-opacity ${v.color}`}>
                      → {v.label}
                    </button>
                  )
                ))}
              </div>
            </div>
            <div className="grid grid-cols-4 gap-4 mt-4 text-xs">
              <div><span className="text-[#8A9DC0]">From</span><div className="font-medium text-[#0A1B33] mt-0.5">{selected.client_name}</div><div className="text-[#8A9DC0]">{selected.client_email}</div></div>
              {selected.client_company && <div><span className="text-[#8A9DC0]">Company</span><div className="font-medium text-[#0A1B33] mt-0.5">{selected.client_company}</div></div>}
              {selected.portal_url && <div><span className="text-[#8A9DC0]">Portal</span><a href={selected.portal_url} target="_blank" rel="noreferrer" className="font-medium text-blue-600 hover:underline mt-0.5 block truncate">{selected.portal_url}</a></div>}
              <div><span className="text-[#8A9DC0]">Category</span><div className="font-medium text-[#0A1B33] mt-0.5">{selected.support_categories?.name || '—'}</div></div>
              <div><span className="text-[#8A9DC0]">Opened</span><div className="font-medium text-[#0A1B33] mt-0.5">{fmtDateFull(selected.created_at)}</div></div>
            </div>
          </div>

          {/* Thread */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {/* Original message */}
            <div className="bg-white border border-[#E2E8F0] p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="text-xs font-bold uppercase tracking-widest text-[#8A9DC0]">{selected.client_name} (original)</div>
                <div className="text-xs text-[#8A9DC0]">{fmtDateFull(selected.created_at)}</div>
              </div>
              <p className="text-sm text-[#1c1917] leading-relaxed whitespace-pre-wrap">{selected.description}</p>
            </div>

            {/* Replies */}
            {replies.map((reply, i) => (
              <div key={i} className={`p-5 border ${reply.is_internal_note ? 'bg-yellow-50 border-yellow-200' : reply.author_type === 'agent' ? 'bg-[#0A1B33] border-[#0A1B33]' : 'bg-white border-[#E2E8F0]'}`}>
                <div className="flex items-center justify-between mb-3">
                  <div className={`text-xs font-bold uppercase tracking-widest flex items-center gap-2 ${reply.author_type === 'agent' ? 'text-[#8A9DC0]' : 'text-[#8A9DC0]'}`}>
                    {reply.is_internal_note && <span className="bg-yellow-200 text-yellow-800 px-1.5 py-0.5 text-xs">Internal note</span>}
                    {reply.author_type === 'agent' ? 'Inspiration Technologies' : selected.client_name}
                  </div>
                  <div className={`text-xs ${reply.author_type === 'agent' ? 'text-[#4A6080]' : 'text-[#8A9DC0]'}`}>{fmtDateFull(reply.created_at)}</div>
                </div>
                <p className={`text-sm leading-relaxed whitespace-pre-wrap ${reply.author_type === 'agent' && !reply.is_internal_note ? 'text-[#C5D3E8]' : 'text-[#1c1917]'}`}>{reply.message}</p>
              </div>
            ))}
          </div>

          {/* Reply composer */}
          {selected.status !== 'closed' && (
            <div className="bg-white border-t border-[#E2E8F0] p-4">
              <div className="flex items-center gap-3 mb-3">
                <button onClick={() => setIsInternal(false)}
                  className={`text-xs px-3 py-1.5 border transition-colors ${!isInternal ? 'bg-[#0A1B33] text-white border-[#0A1B33]' : 'border-[#E2E8F0] text-[#8A9DC0] hover:border-[#0A1B33]'}`}>
                  Reply to client
                </button>
                <button onClick={() => setIsInternal(true)}
                  className={`text-xs px-3 py-1.5 border transition-colors ${isInternal ? 'bg-yellow-500 text-white border-yellow-500' : 'border-[#E2E8F0] text-[#8A9DC0] hover:border-yellow-400'}`}>
                  Internal note
                </button>
                <div className="flex-1" />
                <select value={newStatus} onChange={e => setNewStatus(e.target.value)}
                  className="text-xs border border-[#E2E8F0] px-2 py-1.5 bg-white text-[#0A1B33] focus:outline-none">
                  {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
              <div className="flex gap-3">
                <textarea value={replyMsg} onChange={e => setReplyMsg(e.target.value)}
                  rows={3} placeholder={isInternal ? 'Add an internal note (not sent to client)…' : 'Write a reply to the client…'}
                  className={`flex-1 px-3 py-2.5 border text-sm resize-none focus:outline-none focus:border-[#0A1B33] ${isInternal ? 'border-yellow-200 bg-yellow-50' : 'border-[#E2E8F0]'}`} />
                <button onClick={sendReply} disabled={sending || !replyMsg.trim()}
                  className="px-4 py-2 bg-[#0A1B33] text-white text-sm flex items-center gap-2 disabled:opacity-40 hover:bg-[#0D2440] self-end transition-colors">
                  <Send size={14} /> {sending ? 'Sending…' : 'Send'}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-[#8A9DC0]">
          <Inbox size={40} className="mb-3 opacity-30" />
          <div className="text-sm">Select a ticket to view the conversation</div>
        </div>
      )}
    </div>
  );
}
