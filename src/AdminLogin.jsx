import React, { useState } from 'react';
import { supabase } from './supabase';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const login = async () => {
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError(error.message);
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#0A1B33] flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-white font-bold text-xl tracking-tight">Inspiration Technologies</div>
          <div className="text-[#8A9DC0] text-xs tracking-widest uppercase mt-1">Support Admin</div>
        </div>
        <div className="bg-[#0D2440] border border-[#1A3A5C] p-8 space-y-4">
          {error && <div className="text-red-400 text-sm bg-red-950 border border-red-800 px-3 py-2">{error}</div>}
          <div>
            <label className="block text-xs font-medium text-[#8A9DC0] mb-1.5 uppercase tracking-widest">Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 bg-[#0A1B33] border border-[#1A3A5C] text-white text-sm focus:outline-none focus:border-[#4A7CC0]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#8A9DC0] mb-1.5 uppercase tracking-widest">Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && login()}
              className="w-full px-3 py-2.5 bg-[#0A1B33] border border-[#1A3A5C] text-white text-sm focus:outline-none focus:border-[#4A7CC0]" />
          </div>
          <button onClick={login} disabled={loading}
            className="w-full py-3 bg-white text-[#0A1B33] font-bold text-sm hover:bg-[#E2E8F0] disabled:opacity-50 transition-colors mt-2">
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
}
