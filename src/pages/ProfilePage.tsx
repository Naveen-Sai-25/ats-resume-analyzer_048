import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldCheck, Trash2, User } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { clearAllAccountData, fetchHealth } from '@/lib/api';
import type { BackendHealthStatus } from '@shared/types';

export function ProfilePage() {
  const { user, updateProfileName } = useAuth();
  const [name, setName] = useState(user?.fullName || '');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [health, setHealth] = useState<BackendHealthStatus | null>(null);
  const [clearMsg, setClearMsg] = useState<string | null>(null);

  useEffect(() => {
    setName(user?.fullName || '');
    fetchHealth().then(setHealth).catch(() => null);
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await updateProfileName(name.trim());
    setSavedMsg('Profile updated successfully.');
    setTimeout(() => setSavedMsg(null), 3000);
  };

  const handleClearData = async () => {
    if (!window.confirm('Delete ALL your uploaded resumes and analysis history? This cannot be undone.')) return;
    await clearAllAccountData();
    setClearMsg('All stored resumes and analysis records for your session have been permanently deleted.');
  };

  return (
    <div className="mx-auto max-w-3xl animate-fade-in px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">User Profile & Privacy</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Manage your account details, review backend privacy status, or delete your stored resume data.
      </p>

      {!user ? (
        <div className="card mt-6 p-8 text-center">
          <User className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
            Sign in to view and manage your profile settings.
          </p>
          <Link to="/auth" className="btn-primary mt-5">
            Login / Sign Up
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <div className="card p-6">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Account Information</h2>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="label-text" htmlFor="profName">Full Name</label>
                <input
                  id="profName"
                  className="input-field"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="label-text">Email Address</label>
                <input className="input-field opacity-70" value={user.email} disabled />
                <p className="mt-1 text-xs text-slate-500">
                  Verification status:{' '}
                  <strong className={user.emailVerified ? 'text-emerald-600' : 'text-amber-600'}>
                    {user.emailVerified ? 'Verified' : 'Pending Email Verification'}
                  </strong>
                  {' '}· Auth mode: <span className="font-mono">{user.authMode}</span>
                </p>
              </div>
              <button type="submit" className="btn-primary">
                Save Changes
              </button>
              {savedMsg && (
                <p className="inline-flex items-center gap-1.5 pl-3 text-xs font-medium text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" /> {savedMsg}
                </p>
              )}
            </form>
          </div>

          <div className="card p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <ShieldCheck className="h-5 w-5 text-emerald-500" />
              System & Security Status
            </h2>
            <div className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                <p className="text-slate-500">Storage Backend</p>
                <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                  {health?.storageMode === 'supabase' ? 'Supabase (RLS Protected)' : 'Local Preview Storage'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                <p className="text-slate-500">Suggestion Engine</p>
                <p className="mt-1 font-semibold uppercase text-slate-900 dark:text-white">
                  {health?.aiProvider || 'deterministic'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                <p className="text-slate-500">Upload Limit</p>
                <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                  PDF / DOCX · {health?.maxUploadSizeMb ?? 10} MB max
                </p>
              </div>
            </div>
          </div>

          <div className="card border-rose-200 p-6 dark:border-rose-900/60">
            <h2 className="text-base font-bold text-rose-700 dark:text-rose-400">
              Data Retention & Deletion
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              You have full control over your uploaded resumes and generated analysis records. Deleting your
              data removes files and database rows immediately.
            </p>
            <button
              type="button"
              onClick={handleClearData}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950"
            >
              <Trash2 className="h-4 w-4" /> Delete All My Resumes & Analyses
            </button>
            {clearMsg && <p className="mt-3 text-xs font-medium text-emerald-600">{clearMsg}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
