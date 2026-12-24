import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Loader2, Lock, MessageSquare, Send } from 'lucide-react';
import { submitContactMessage } from '@/lib/api';

interface ContactErrors {
  name?: string;
  email?: string;
  subject?: string;
  message?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<ContactErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clearField = (field: keyof ContactErrors) => {
    if (fieldErrors[field]) setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validate = (): boolean => {
    const next: ContactErrors = {};
    if (name.trim().length < 2) next.name = 'Please enter your name.';
    if (!email.trim()) next.email = 'Please enter your email address.';
    else if (!EMAIL_RE.test(email.trim())) next.email = 'Please enter a valid email address.';
    if (subject.trim().length < 3) next.subject = 'Please enter a brief subject.';
    if (message.trim().length < 10) next.message = 'Please share a bit more detail (at least 10 characters).';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await submitContactMessage({
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim(),
      });
      setSuccess(res.message);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send your message right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (hasError: boolean) =>
    `block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:outline-none focus:ring-2 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500 ${
      hasError
        ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
        : 'border-slate-300 focus:border-brand-600 focus:ring-brand-600/15 dark:border-slate-700 dark:focus:border-brand-400'
    }`;

  return (
    <div className="mx-auto max-w-5xl animate-fade-in px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        {/* Left column — calm context panel matching AuthPage */}
        <aside className="flex flex-col justify-between bg-slate-900 px-8 py-10 text-slate-100 lg:col-span-5 lg:px-10 dark:border-r dark:border-slate-800 dark:bg-slate-950">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Contact us</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Send a message if a resume did not read correctly, you noticed a question about your
              score, or you need help with your account.
            </p>

            <ul className="mt-8 space-y-4 text-sm text-slate-200">
              <li className="flex items-start gap-3">
                <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <span>Include the file format (PDF or DOCX) if reporting an upload issue.</span>
              </li>
              <li className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <span>Messages are delivered straight to our inbox and usually answered within 1–2 days.</span>
              </li>
              <li className="flex items-start gap-3">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <span>Please do not paste passwords or private files inside the message box.</span>
              </li>
            </ul>
          </div>

          <p className="mt-10 border-t border-slate-800 pt-5 text-xs text-slate-400">
            Want to remove your saved resumes or history? Visit{' '}
            <Link to="/about#privacy" className="text-slate-200 underline hover:text-white">
              Data privacy
            </Link>{' '}
            or manage your data inside your Profile page.
          </p>
        </aside>

        {/* Right column — accessible form matching AuthPage */}
        <section className="px-6 py-8 sm:px-10 sm:py-10 lg:col-span-7">
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-text" htmlFor="cName">Full name</label>
                <input
                  id="cName"
                  type="text"
                  autoComplete="name"
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? 'cName-error' : undefined}
                  className={inputClass(Boolean(fieldErrors.name))}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearField('name');
                  }}
                  placeholder="Your name"
                />
                {fieldErrors.name && (
                  <p id="cName-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label className="label-text" htmlFor="cEmail">Email address</label>
                <input
                  id="cEmail"
                  type="email"
                  autoComplete="email"
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'cEmail-error' : undefined}
                  className={inputClass(Boolean(fieldErrors.email))}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearField('email');
                  }}
                  placeholder="you@example.com"
                />
                {fieldErrors.email && (
                  <p id="cEmail-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {fieldErrors.email}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="label-text" htmlFor="cSubject">Subject</label>
              <input
                id="cSubject"
                type="text"
                aria-invalid={Boolean(fieldErrors.subject)}
                aria-describedby={fieldErrors.subject ? 'cSubject-error' : undefined}
                className={inputClass(Boolean(fieldErrors.subject))}
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  clearField('subject');
                }}
                placeholder="e.g., Issue uploading a PDF resume"
              />
              {fieldErrors.subject && (
                <p id="cSubject-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {fieldErrors.subject}
                </p>
              )}
            </div>

            <div>
              <label className="label-text" htmlFor="cMessage">Message</label>
              <textarea
                id="cMessage"
                rows={5}
                aria-invalid={Boolean(fieldErrors.message)}
                aria-describedby={fieldErrors.message ? 'cMessage-error' : undefined}
                className={`${inputClass(Boolean(fieldErrors.message))} resize-y`}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  clearField('message');
                }}
                placeholder="Share details about your question or feedback..."
              />
              {fieldErrors.message && (
                <p id="cMessage-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {fieldErrors.message}
                </p>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {submitting ? 'Sending…' : 'Send message'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
