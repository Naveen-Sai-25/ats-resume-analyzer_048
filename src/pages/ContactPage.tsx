import React, { useState } from 'react';
import { CheckCircle2, Loader2, Mail, Send } from 'lucide-react';
import { submitContactMessage } from '@/lib/api';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await submitContactMessage({ name, email, subject, message });
      setSuccess(res.message);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl animate-fade-in px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
          <Mail className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Contact Us
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Have feedback on scoring accuracy, a parsing issue, or privacy inquiry? Send us a message.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-4 p-6 sm:p-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text" htmlFor="cName">Full Name</label>
            <input
              id="cName"
              required
              className="input-field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
            />
          </div>
          <div>
            <label className="label-text" htmlFor="cEmail">Email</label>
            <input
              id="cEmail"
              type="email"
              required
              className="input-field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
        </div>
        <div>
          <label className="label-text" htmlFor="cSubject">Subject</label>
          <input
            id="cSubject"
            required
            className="input-field"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g., Question about Job Match scoring"
          />
        </div>
        <div>
          <label className="label-text" htmlFor="cMessage">Message</label>
          <textarea
            id="cMessage"
            rows={5}
            required
            className="input-field resize-y"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Share details of your question or feedback..."
          />
        </div>

        {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {success}
          </div>
        )}

        <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Send Message
        </button>
      </form>
    </div>
  );
}
