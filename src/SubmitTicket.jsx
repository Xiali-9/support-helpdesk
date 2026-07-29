import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { Upload, AlertCircle, CheckCircle, ChevronRight } from 'lucide-react';

const PRIORITIES = [
  { value: 'low', label: 'Low', desc: 'Minor issue, no urgency' },
  { value: 'normal', label: 'Normal', desc: 'Standard support request' },
  { value: 'high', label: 'High', desc: 'Significant impact on operations' },
  { value: 'critical', label: 'Critical', desc: 'Platform down or data loss' },
];

export default function SubmitTicket() {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({
    client_name: '', client_email: '', client_company: '',
    portal_url: '', category_id: '', subject: '',
    description: '', priority: 'normal',
  });
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    supabase.from('support_categories').select('*').eq('is_active', true).order('sort_order').then(({ data }) => {
      setCategories(data || []);
    });
  }, []);

  const set = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

  const uploadFiles = async () => {
    const paths = [];
    for (const file of files) {
      const path = `tickets/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error } = await supabase.storage.from('support-attachments').upload(path, file);
      if (!error) paths.push(path);
    }
    return paths;
  };

  const handleSubmit = async () => {
    setError(null);
    if (!form.client_name || !form.client_email || !form.subject || !form.description) {
      setError('Please fill in all required fields.');
      return;
    }
    setSubmitting(true);
    try {
      const attachment_paths = files.length ? await uploadFiles() : [];
      const { data, error: fnErr } = await supabase.functions.invoke('submit-ticket', {
        body: { ...form, attachment_paths },
      });
      if (fnErr) throw fnErr;
      if (data?.error) throw new Error(data.error);
      setSubmitted(data.reference);
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <div className="bg-[#0A1B33] text-white p-8 text-center">
            <CheckCircle size={40} className="mx-auto mb-4 text-emerald-400" />
            <h1 className="font-bold text-xl mb-2">Ticket submitted</h1>
            <p className="text-[#8A9DC0] text-sm mb-6">We've received your request and will respond shortly.</p>
            <div className="bg-[#0D2440] rounded px-6 py-4 mb-6">
              <div className="text-[#8A9DC0] text-xs uppercase tracking-widest mb-1">Your reference number</div>
              <div className="font-mono text-2xl font-bold text-white">{submitted}</div>
            </div>
            <p className="text-[#8A9DC0] text-xs">A confirmation has been sent to {form.client_email}. Use your reference number to check ticket status.</p>
          </div>
          <div className="bg-white border-t-0 border border-[#E2E8F0] p-6">
            <button
              onClick={() => window.location.href = `/ticket/${submitted}`}
              className="w-full flex items-center justify-between px-4 py-3 border border-[#CBD5E0] text-sm text-[#0A1B33] hover:bg-[#F6F7F9] transition-colors">
              <span>View ticket status</span>
              <ChevronRight size={16} />
            </button>
            <button
              onClick={() => { setSubmitted(null); setForm({ client_name: '', client_email: '', client_company: '', portal_url: '', category_id: '', subject: '', description: '', priority: 'normal' }); setFiles([]); }}
              className="w-full mt-2 px-4 py-3 text-sm text-[#8A9DC0] hover:text-[#0A1B33] transition-colors">
              Submit another ticket
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9]">
      {/* Header */}
      <header className="bg-[#0A1B33] px-6 py-5">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div>
            <div className="text-white font-bold text-lg tracking-tight">Inspiration Technologies</div>
            <div className="text-[#8A9DC0] text-xs tracking-widest uppercase mt-0.5">Technical Support</div>
          </div>
          <button
            onClick={() => window.location.href = '/ticket/'}
            className="text-[#8A9DC0] hover:text-white text-sm transition-colors">
            Track a ticket →
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-10 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#0A1B33]">Submit a support ticket</h1>
          <p className="text-[#8A9DC0] text-sm mt-1">Report a technical issue with your Inspiration Technologies platform. We aim to respond within 4 hours for critical issues.</p>
        </div>

        {error && (
          <div className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
            <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
            {error}
          </div>
        )}

        <div className="bg-white border border-[#E2E8F0] p-6 space-y-5">
          <div className="text-xs font-bold uppercase tracking-widest text-[#8A9DC0]">Your details</div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#0A1B33] mb-1.5">Full name <span className="text-red-500">*</span></label>
              <input value={form.client_name} onChange={e => set('client_name', e.target.value)}
                className="w-full px-3 py-2 border border-[#CBD5E0] text-sm focus:outline-none focus:border-[#0A1B33]" placeholder="Your name" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0A1B33] mb-1.5">Email address <span className="text-red-500">*</span></label>
              <input type="email" value={form.client_email} onChange={e => set('client_email', e.target.value)}
                className="w-full px-3 py-2 border border-[#CBD5E0] text-sm focus:outline-none focus:border-[#0A1B33]" placeholder="you@yourcompany.com" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#0A1B33] mb-1.5">Organisation</label>
              <input value={form.client_company} onChange={e => set('client_company', e.target.value)}
                className="w-full px-3 py-2 border border-[#CBD5E0] text-sm focus:outline-none focus:border-[#0A1B33]" placeholder="Your company name" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0A1B33] mb-1.5">Affected portal URL</label>
              <input value={form.portal_url} onChange={e => set('portal_url', e.target.value)}
                className="w-full px-3 py-2 border border-[#CBD5E0] text-sm focus:outline-none focus:border-[#0A1B33]" placeholder="https://yourportal.vercel.app" />
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] p-6 space-y-5">
          <div className="text-xs font-bold uppercase tracking-widest text-[#8A9DC0]">Issue details</div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#0A1B33] mb-1.5">Category</label>
              <select value={form.category_id} onChange={e => set('category_id', e.target.value)}
                className="w-full px-3 py-2 border border-[#CBD5E0] text-sm focus:outline-none focus:border-[#0A1B33] bg-white">
                <option value="">Select category…</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0A1B33] mb-1.5">Priority</label>
              <select value={form.priority} onChange={e => set('priority', e.target.value)}
                className="w-full px-3 py-2 border border-[#CBD5E0] text-sm focus:outline-none focus:border-[#0A1B33] bg-white">
                {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label} — {p.desc}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0A1B33] mb-1.5">Subject <span className="text-red-500">*</span></label>
            <input value={form.subject} onChange={e => set('subject', e.target.value)}
              className="w-full px-3 py-2 border border-[#CBD5E0] text-sm focus:outline-none focus:border-[#0A1B33]" placeholder="Brief description of the issue" />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0A1B33] mb-1.5">Description <span className="text-red-500">*</span></label>
            <textarea value={form.description} onChange={e => set('description', e.target.value)} rows={6}
              className="w-full px-3 py-2 border border-[#CBD5E0] text-sm focus:outline-none focus:border-[#0A1B33] resize-y"
              placeholder="Describe the issue in detail — what you were doing, what happened, what you expected to happen, and any error messages you saw." />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0A1B33] mb-1.5">Attachments</label>
            <label className="flex items-center gap-2 px-4 py-3 border border-dashed border-[#CBD5E0] text-sm text-[#8A9DC0] hover:border-[#0A1B33] hover:text-[#0A1B33] cursor-pointer transition-colors">
              <Upload size={15} />
              {files.length ? `${files.length} file(s) selected` : 'Upload screenshots or logs (optional)'}
              <input type="file" multiple accept="image/*,.pdf,.txt,.log,.csv" onChange={e => setFiles(Array.from(e.target.files || []))} className="hidden" />
            </label>
            {files.length > 0 && (
              <div className="mt-2 space-y-1">
                {files.map((f, i) => (
                  <div key={i} className="flex items-center justify-between text-xs text-[#8A9DC0] bg-[#F6F7F9] px-3 py-1.5">
                    <span>{f.name}</span>
                    <button onClick={() => setFiles(prev => prev.filter((_, j) => j !== i))} className="text-red-400 hover:text-red-600 ml-3">×</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full py-3.5 bg-[#0A1B33] text-white font-medium text-sm hover:bg-[#0D2440] disabled:opacity-50 transition-colors">
          {submitting ? 'Submitting…' : 'Submit support ticket'}
        </button>

        <p className="text-xs text-[#8A9DC0] text-center">
          Already have a ticket? <a href="/ticket/" className="text-[#0A1B33] hover:underline">Check its status →</a>
        </p>
      </main>
    </div>
  );
}
