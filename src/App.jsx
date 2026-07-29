import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import SubmitTicket from './SubmitTicket';
import TicketStatus from './TicketStatus';
import AdminLogin from './AdminLogin';
import AdminWorkspace from './AdminWorkspace';

const path = window.location.pathname;
const isAdmin = path.startsWith('/admin');
const isTicketStatus = path.startsWith('/ticket/');
const ticketRef = isTicketStatus ? path.split('/ticket/')[1] : null;

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (isTicketStatus) return <TicketStatus reference={ticketRef} />;
  if (!isAdmin) return <SubmitTicket />;
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[#0A1B33]"><div className="text-[#8A9DC0] text-xs tracking-widest uppercase">Loading…</div></div>;
  if (!session) return <AdminLogin />;
  return <AdminWorkspace session={session} />;
}
