import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { Search, Clock, CheckCircle, AlertCircle, MessageSquare } from 'lucide-react';

const STATUS_CONFIG = {
  open:            { label: 'Open',             color: 'text-blue-700 bg-blue-50 border-blue-200' },
  in_progress:     { label: 'In progress',      color: 'text-amber-700 bg-amber-50 border-amber-200' },
  waiting_client:  { label: 'Waiting for you',  color: 'text-purple-700 bg-purple-50 border-purple-200' },
  resolved:        { label: 'Resolved',         color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  closed:          { label: 'Closed',           color: 'text-stone-600 bg-stone-100 border-stone-200' },
};

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function TicketStatus({ reference: initialRef }) {
  const [searchRef, setSearchRef] = useState(initialRef || '');
  const [ticket, setTicket] = useState(null);
  const [replies, setReplies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (initialRef) lookup(initialRef);
  }, []);

  const lookup = async (ref) => {
    setLoading(true);
    setError(null);
    setTicket(null);
    setReplies([]);
    try {
      const { data, error } = await supabase
        .from('support_tickets')
        .select('*, support_categories(name)')
        .eq('reference', ref.toUpperCase().trim())
        .single();
      if (error || !data) throw new Error('Ticket not found. Check your reference number and try again.');
      setTicket(data);

      const { data: replyData } = await supabase
        .from('support_replies')
        .select('*')
        .eq('ticket_id', data.id)
        .eq('is_internal_note', false)
        .order('created_at');
      setReplies(replyData || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setSearched(true);
    }
  };

  const st = ticket ? STATUS_CONFIG[ticket.status] || STATUS_CONFIG.open : null;

  return (
    <div className="min-h-screen bg-[#F6F7F9]">
      <header className="bg-[#0A1B33] px-6 py-5">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div>
            <div className="text-white font-bold text-lg tracking-tight">Inspiration Technologies</div>
            <div className="text-[#8A9DC0] text-xs tracking-widest uppercase mt-0.5">Technical Support</div>
          </div>
          <a href="/" className="text-[#8A9DC0] hover:text-white text-sm transition-colors">Submit a ticket →</a>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-10 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#0A1B33]">Check ticket status</h1>
          <p className="text-[#8A9DC0] text-sm mt-1">Enter your ticket reference number to see the current status and any replies.</p>
        </div>

        <div className="flex gap-3">
          <input
            value={searchRef}
            onChange={e => setSearchRef(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && lookup(searchRef)}
            placeholder="IT-2026-0001"
            className="flex-1 px-4 py-3 border border-[#CBD5E0] text-sm font-mono focus:outline-none focus:border-[#0A1B33] bg-white uppercase"
          />
          <button
            onClick={() => lookup(searchRef)}
            disabled={loading || !searchRef.trim()}
            className="px-5 py-3 bg-[#0A1B33] text-white text-sm hover:bg-[#0D2440] disabled:opacity-50 flex items-center gap-2">
            <Search size={15} /> {loading ? 'Searching…' : 'Find ticket'}
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
            <AlertCircle size={16} className="mt-0.5 flex-shrink-0" /> {error}
          </div>
        )}

        {ticket && (
          <div className="space-y-4">
            {/* Ticket header */}
            <div className="bg-white border border-[#E2E8F0] p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <div className="font-mono text-sm text-[#8A9DC0] mb-1">{ticket.reference}</div>
                  <h2 className="font-bold text-[#0A1B33] text-lg">{ticket.subject}</h2>
                </div>
                <span className={`text-xs font-medium px-2.5 py-1 border ${st?.color}`}>{st?.label}</span>
              </div>
              <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
                {ticket.support_categories?.name && (
                  <div><span className="text-[#8A9DC0]">Category: </span>{ticket.support_categories.name}</div>
                )}
                <div><span className="text-[#8A9DC0]">Priority: </span><span className="capitalize">{ticket.priority}</span></div>
                <div><span className="text-[#8A9DC0]">Submitted: </span>{fmtDate(ticket.created_at)}</div>
                {ticket.first_response_at && <div><span className="text-[#8A9DC0]">First response: </span>{fmtDate(ticket.first_response_at)}</div>}
              </div>
            </div>

            {/* Original message */}
            <div className="bg-white border border-[#E2E8F0] p-6">
              <div className="text-xs font-bold uppercase tracking-widest text-[#8A9DC0] mb-3 flex items-center gap-2">
                <MessageSquare size={12} /> Your message
              </div>
              <p className="text-sm text-[#1c1917] leading-relaxed whitespace-pre-wrap">{ticket.description}</p>
            </div>

            {/* Replies */}
            {replies.length > 0 && (
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-widest text-[#8A9DC0]">Replies</div>
                {replies.map((reply, i) => (
                  <div key={i} className={`border p-5 ${reply.author_type === 'agent' ? 'bg-[#0A1B33] border-[#0A1B33]' : 'bg-white border-[#E2E8F0]'}`}>
                    <div className="flex items-center justify-between mb-3">
                      <div className={`text-xs font-bold uppercase tracking-widest ${reply.author_type === 'agent' ? 'text-[#8A9DC0]' : 'text-[#8A9DC0]'}`}>
                        {reply.author_type === 'agent' ? 'Inspiration Technologies' : ticket.client_name}
                      </div>
                      <div className={`text-xs ${reply.author_type === 'agent' ? 'text-[#4A6080]' : 'text-[#8A9DC0]'}`}>{fmtDate(reply.created_at)}</div>
                    </div>
                    <p className={`text-sm leading-relaxed whitespace-pre-wrap ${reply.author_type === 'agent' ? 'text-[#C5D3E8]' : 'text-[#1c1917]'}`}>{reply.message}</p>
                  </div>
                ))}
              </div>
            )}

            {ticket.status === 'resolved' && (
              <div className="bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 flex items-center gap-3">
                <CheckCircle size={16} className="flex-shrink-0" />
                This ticket has been resolved. If you need further help, please submit a new ticket.
              </div>
            )}

            {ticket.status === 'waiting_client' && (
              <div className="bg-purple-50 border border-purple-200 p-4 text-sm text-purple-800 flex items-center gap-3">
                <Clock size={16} className="flex-shrink-0" />
                We're waiting for more information from you. Please reply to the email from our support team.
              </div>
            )}
          </div>
        )}

        {searched && !ticket && !error && !loading && (
          <div className="text-center py-12 text-[#8A9DC0] text-sm">No ticket found with that reference.</div>
        )}
      </main>
    </div>
  );
}
