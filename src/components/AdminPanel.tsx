import React, { useCallback, useEffect, useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import {
  CheckCircle2,
  Copy,
  KeyRound,
  MessageSquare,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import {
  ADMIN_OWNER_EMAIL,
  AccessCodeDoc,
  AppConfig,
  UserProfile,
  UserStatus,
  auth,
  createAccessCode,
  deleteAccessCode,
  generateAccessCode,
  listAccessCodes,
  listAllUsers,
  saveAppConfig,
  setAdminRole,
  updateAccessCode,
  updateUserByAdmin,
} from '../lib/firebase';

interface AdminPanelProps {
  currentUserUid: string;
  appConfig: AppConfig;
  onConfigSaved: (next: AppConfig) => void;
}

function formatDate(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return '—';
  try {
    return ts.toDate().toLocaleString([], {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUserUid,
  appConfig,
  onConfigSaved,
}) => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [codes, setCodes] = useState<AccessCodeDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | UserStatus>('all');
  const [search, setSearch] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Access code form state
  const [newCode, setNewCode] = useState(generateAccessCode());
  const [newLabel, setNewLabel] = useState('');
  const [newMaxUses, setNewMaxUses] = useState(10);
  const [issuedCode, setIssuedCode] = useState<{ code: string; label: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // App notice form state
  const [welcomeTitle, setWelcomeTitle] = useState(appConfig.welcomeTitle);
  const [welcomeMessage, setWelcomeMessage] = useState(appConfig.welcomeMessage);
  const [contactNote, setContactNote] = useState(appConfig.contactNote);
  const [savingConfig, setSavingConfig] = useState(false);

  const flash = (kind: 'ok' | 'err', text: string) => {
    setFeedback({ kind, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const [u, c] = await Promise.all([listAllUsers(), listAccessCodes()]);
      setUsers(u);
      setCodes(c);
      const drafts: Record<string, string> = {};
      u.forEach((user) => {
        drafts[user.uid] = user.adminNote || '';
      });
      setNoteDrafts(drafts);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to load admin records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  useEffect(() => {
    setWelcomeTitle(appConfig.welcomeTitle);
    setWelcomeMessage(appConfig.welcomeMessage);
    setContactNote(appConfig.contactNote);
  }, [appConfig]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      flash('err', 'Clipboard access was blocked. Please copy the code manually.');
    }
  };

  const handleStatusChange = async (user: UserProfile, status: UserStatus) => {
    setBusyUid(user.uid);
    try {
      await updateUserByAdmin(user.uid, { status });
      setUsers((prev) => prev.map((u) => (u.uid === user.uid ? { ...u, status } : u)));
      flash('ok', `${user.email} marked as ${status}.`);
    } catch {
      flash('err', 'Could not update user status.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleAdmin = async (user: UserProfile) => {
    if (user.uid === currentUserUid) {
      flash('err', 'You cannot remove your own admin access.');
      return;
    }
    const grant = user.role !== 'admin';
    setBusyUid(user.uid);
    try {
      await setAdminRole(currentUserUid, user, grant);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === user.uid
            ? { ...u, role: grant ? 'admin' : 'user', status: grant ? 'approved' : u.status }
            : u
        )
      );
      flash('ok', grant ? `${user.email} granted admin privilege.` : `Admin privilege removed from ${user.email}.`);
    } catch {
      flash('err', 'Could not update admin privilege.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleSaveNote = async (user: UserProfile) => {
    const note = (noteDrafts[user.uid] ?? '').trim().slice(0, 300);
    setBusyUid(user.uid);
    try {
      await updateUserByAdmin(user.uid, { adminNote: note });
      setUsers((prev) => prev.map((u) => (u.uid === user.uid ? { ...u, adminNote: note } : u)));
      flash('ok', `Saved note for ${user.email}.`);
    } catch {
      flash('err', 'Could not save helper note.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleSendPasswordReset = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email);
      flash('ok', `Password reset email sent to ${email}.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not send reset email.');
    }
  };

  const handleCreateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = newCode.trim().toUpperCase();
    if (raw.length < 6) {
      flash('err', 'Access code must be at least 6 characters.');
      return;
    }
    try {
      const created = await createAccessCode(currentUserUid, raw, newLabel, newMaxUses);
      setCodes((prev) => [created, ...prev.filter((c) => c.codeHash !== created.codeHash)]);
      setIssuedCode({ code: raw, label: created.label });
      setNewCode(generateAccessCode());
      setNewLabel('');
      flash('ok', 'Access code created. Copy it now — only a secure hash is stored.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not create access code.');
    }
  };

  const handleToggleCodeActive = async (code: AccessCodeDoc) => {
    try {
      await updateAccessCode(code.codeHash, { active: !code.active });
      setCodes((prev) =>
        prev.map((c) => (c.codeHash === code.codeHash ? { ...c, active: !c.active } : c))
      );
      flash('ok', `Access code "${code.label}" ${code.active ? 'revoked' : 're-activated'}.`);
    } catch {
      flash('err', 'Could not update access code.');
    }
  };

  const handleDeleteCode = async (code: AccessCodeDoc) => {
    try {
      await deleteAccessCode(code.codeHash);
      setCodes((prev) => prev.filter((c) => c.codeHash !== code.codeHash));
      flash('ok', `Deleted access code "${code.label}".`);
    } catch {
      flash('err', 'Could not delete access code.');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await saveAppConfig(currentUserUid, {
        welcomeTitle,
        welcomeMessage,
        contactNote,
      });
      onConfigSaved({
        welcomeTitle: welcomeTitle.trim(),
        welcomeMessage: welcomeMessage.trim(),
        contactNote: contactNote.trim(),
      });
      flash('ok', 'Welcome message and help notice updated.');
    } catch {
      flash('err', 'Could not save app notice.');
    } finally {
      setSavingConfig(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (filterStatus !== 'all' && u.status !== filterStatus) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      (u.adminNote || '').toLowerCase().includes(q)
    );
  });

  const pendingCount = users.filter((u) => u.status === 'pending').length;
  const approvedCount = users.filter((u) => u.status === 'approved').length;

  const shareMessage = issuedCode
    ? [
        'AXUM EC2 Beam Detailer(ETABS IMPORTED)',
        `Open app: ${window.location.origin}`,
        '1. Sign in with Google or create an email/password account.',
        `2. On the approval screen, enter access code: ${issuedCode.code}`,
        issuedCode.label ? `(${issuedCode.label})` : '',
        'Need help? Contact Eng. Mesgina Gebreegziabiher Haftu.',
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  return (
    <div className="space-y-6">
      {/* Admin Header Summary */}
      <div className="bg-[#0a192f] border border-[#1c3557] rounded-lg px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-white">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-[#0f2544] border border-[#2c4a75] rounded-md">
            <Shield className="w-5 h-5 text-[#38bdf8]" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold">
              Admin Control Center — User Access &amp; Support
            </h2>
            <p className="text-[11px] text-[#93b4d8]">
              Primary owner: {ADMIN_OWNER_EMAIL} · {users.length} total users ({pendingCount}{' '}
              pending, {approvedCount} approved) · {codes.filter((c) => c.active).length} active
              codes
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void refreshData()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1c3557] border border-[#355a8c] rounded-md hover:bg-[#24436e]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh list
        </button>
      </div>

      {feedback && (
        <div
          className={`px-4 py-2.5 text-xs rounded-md border flex items-center gap-2 ${
            feedback.kind === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Section 1: Issue Access Codes / Passwords */}
      <section className="bg-white border border-[#b7c7db] rounded-lg overflow-hidden shadow-xs">
        <div className="px-5 py-3 bg-[#0f2544] border-b border-[#1c3557] flex items-center gap-2 text-white">
          <KeyRound className="w-4 h-4 text-[#38bdf8]" />
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Access Codes / Invite Passwords (Send to Users)
          </h3>
        </div>
        <div className="p-5 space-y-4 text-xs">
          <p className="text-slate-600">
            Generate an access code and send it to students or engineers. Only a secure SHA-256 hash
            is stored in the database — copy the code right after creating it.
          </p>

          <form onSubmit={handleCreateCode} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <label className="md:col-span-4 space-y-1">
              <span className="font-semibold text-[#1c3557]">Access code</span>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  minLength={6}
                  maxLength={64}
                  required
                  className="flex-1 px-2.5 py-2 font-mono uppercase border border-[#b7c7db] rounded-md bg-[#f8fafc] text-[#0a192f] focus:bg-white focus:outline-none focus:border-[#1d4ed8]"
                />
                <button
                  type="button"
                  onClick={() => setNewCode(generateAccessCode())}
                  className="px-2.5 py-2 border border-[#b7c7db] rounded-md bg-white text-[#1c3557] hover:bg-[#e6eef8] whitespace-nowrap"
                >
                  New
                </button>
              </div>
            </label>

            <label className="md:col-span-4 space-y-1">
              <span className="font-semibold text-[#1c3557]">Label (batch / client name)</span>
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                maxLength={80}
                placeholder="e.g. Mekelle Structural Batch 2026"
                className="w-full px-2.5 py-2 border border-[#b7c7db] rounded-md bg-[#f8fafc] text-[#0a192f] focus:bg-white focus:outline-none focus:border-[#1d4ed8]"
              />
            </label>

            <label className="md:col-span-2 space-y-1">
              <span className="font-semibold text-[#1c3557]">Max users</span>
              <input
                type="number"
                min={1}
                max={500}
                value={newMaxUses}
                onChange={(e) => setNewMaxUses(Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
                className="w-full px-2.5 py-2 font-mono tabular-nums border border-[#b7c7db] rounded-md bg-[#f8fafc] text-[#0a192f] focus:bg-white focus:outline-none focus:border-[#1d4ed8]"
              />
            </label>

            <div className="md:col-span-2">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 font-semibold text-white bg-[#1d4ed8] rounded-md hover:bg-[#1e40af] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Code
              </button>
            </div>
          </form>

          {issuedCode && (
            <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-md space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-emerald-900">
                    Ready to send — copy this code now (shown once)
                  </div>
                  <div className="font-mono text-base font-bold text-[#0a192f] tracking-wider mt-0.5">
                    {issuedCode.code}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText('code', issuedCode.code)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-white bg-[#0a192f] rounded hover:bg-[#143058]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedKey === 'code' ? 'Copied code' : 'Copy Code'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText('msg', shareMessage)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-emerald-900 bg-white border border-emerald-400 rounded hover:bg-emerald-100"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedKey === 'msg' ? 'Copied message' : 'Copy Message to Send'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {codes.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f2f6fb] text-[#1c3557]">
                    <th className="border border-[#cbd6e4] px-3 py-2 text-left">Label</th>
                    <th className="border border-[#cbd6e4] px-3 py-2 text-center">Usage</th>
                    <th className="border border-[#cbd6e4] px-3 py-2 text-center">Status</th>
                    <th className="border border-[#cbd6e4] px-3 py-2 text-left">Created</th>
                    <th className="border border-[#cbd6e4] px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {codes.map((c) => (
                    <tr key={c.codeHash} className="hover:bg-[#f8fafc]">
                      <td className="border border-[#cbd6e4] px-3 py-1.5 font-medium text-[#0a192f]">
                        {c.label}
                        <span className="ml-2 font-mono text-[10px] text-slate-400">
                          #{c.codeHash.slice(0, 8)}
                        </span>
                      </td>
                      <td className="border border-[#cbd6e4] px-3 py-1.5 text-center font-mono tabular-nums">
                        {c.usedCount} / {c.maxUses}
                      </td>
                      <td className="border border-[#cbd6e4] px-3 py-1.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10.5px] font-semibold ${
                            c.active
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {c.active ? 'Active' : 'Revoked'}
                        </span>
                      </td>
                      <td className="border border-[#cbd6e4] px-3 py-1.5 text-slate-500">
                        {formatDate(c.createdAt)}
                      </td>
                      <td className="border border-[#cbd6e4] px-3 py-1.5 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => void handleToggleCodeActive(c)}
                          className="px-2 py-1 text-[11px] font-medium border border-[#b7c7db] rounded bg-white text-[#1c3557] hover:bg-[#e6eef8]"
                        >
                          {c.active ? 'Revoke' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCode(c)}
                          title="Delete access code"
                          className="p-1 text-red-700 border border-red-200 rounded bg-white hover:bg-red-50 align-middle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Manage Users */}
      <section className="bg-white border border-[#b7c7db] rounded-lg overflow-hidden shadow-xs">
        <div className="px-5 py-3 bg-[#0f2544] border-b border-[#1c3557] flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#38bdf8]" />
            <h3 className="text-xs font-bold uppercase tracking-wider">
              Registered Users &amp; Approvals
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email..."
              className="px-2.5 py-1 rounded bg-[#0a192f] border border-[#2c4a75] text-white placeholder-[#7f9ec2] focus:outline-none focus:border-[#38bdf8]"
            />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'all' | UserStatus)}
              className="px-2 py-1 rounded bg-[#0a192f] border border-[#2c4a75] text-white focus:outline-none focus:border-[#38bdf8]"
            >
              <option value="all">All ({users.length})</option>
              <option value="pending">Pending ({pendingCount})</option>
              <option value="approved">Approved ({approvedCount})</option>
              <option value="suspended">
                Suspended ({users.filter((u) => u.status === 'suspended').length})
              </option>
            </select>
          </div>
        </div>

        <div className="p-4 overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#f2f6fb] text-[#1c3557]">
                <th className="border border-[#cbd6e4] px-2.5 py-2 text-left">User</th>
                <th className="border border-[#cbd6e4] px-2.5 py-2 text-center">Status</th>
                <th className="border border-[#cbd6e4] px-2.5 py-2 text-center">Role</th>
                <th className="border border-[#cbd6e4] px-2.5 py-2 text-left">Last Sign-In</th>
                <th className="border border-[#cbd6e4] px-2.5 py-2 text-left">Helper Note</th>
                <th className="border border-[#cbd6e4] px-2.5 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                    {loading ? 'Loading users...' : 'No users match this filter.'}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isBusy = busyUid === u.uid;
                  const isOwnerRow = u.email.toLowerCase() === ADMIN_OWNER_EMAIL;
                  return (
                    <tr key={u.uid} className="hover:bg-[#f8fafc]">
                      <td className="border border-[#cbd6e4] px-2.5 py-2">
                        <div className="font-semibold text-[#0a192f]">{u.displayName || '—'}</div>
                        <div className="font-mono text-[11px] text-slate-500">{u.email}</div>
                      </td>
                      <td className="border border-[#cbd6e4] px-2.5 py-2 text-center">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10.5px] font-semibold ${
                            u.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : u.status === 'suspended'
                                ? 'bg-red-50 text-red-800 border border-red-200'
                                : 'bg-amber-50 text-amber-900 border border-amber-200'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="border border-[#cbd6e4] px-2.5 py-2 text-center font-mono text-[11px]">
                        {isOwnerRow ? 'owner' : u.role}
                      </td>
                      <td className="border border-[#cbd6e4] px-2.5 py-2 text-[11px] text-slate-500 whitespace-nowrap">
                        {formatDate(u.lastLoginAt)}
                      </td>
                      <td className="border border-[#cbd6e4] px-2.5 py-2 min-w-[200px]">
                        <div className="flex gap-1">
                          <input
                            type="text"
                            value={noteDrafts[u.uid] ?? ''}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({ ...prev, [u.uid]: e.target.value }))
                            }
                            maxLength={300}
                            placeholder="Add note..."
                            className="flex-1 px-2 py-1 text-[11px] border border-[#cbd6e4] rounded bg-white text-[#0a192f] focus:outline-none focus:border-[#1d4ed8]"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleSaveNote(u)}
                            className="px-2 py-1 text-[10.5px] font-medium bg-[#f2f6fb] border border-[#b7c7db] rounded text-[#1c3557] hover:bg-[#e6eef8]"
                          >
                            Save
                          </button>
                        </div>
                      </td>
                      <td className="border border-[#cbd6e4] px-2.5 py-2 text-right whitespace-nowrap space-x-1">
                        {u.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(u, 'approved')}
                            className="px-2 py-1 text-[11px] font-medium text-white bg-emerald-700 rounded hover:bg-emerald-800 disabled:opacity-50"
                          >
                            Approve
                          </button>
                        )}
                        {!isOwnerRow && u.status !== 'suspended' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(u, 'suspended')}
                            className="px-2 py-1 text-[11px] font-medium text-red-800 bg-red-50 border border-red-200 rounded hover:bg-red-100 disabled:opacity-50"
                          >
                            Suspend
                          </button>
                        )}
                        {!isOwnerRow && u.uid !== currentUserUid && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleAdmin(u)}
                            className="px-2 py-1 text-[11px] font-medium text-[#1c3557] bg-[#e6eef8] border border-[#b7c7db] rounded hover:bg-[#dbe6f3] disabled:opacity-50"
                          >
                            {u.role === 'admin' ? 'Remove Admin' : 'Make Admin'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleSendPasswordReset(u.email)}
                          className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
                        >
                          Reset PW
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: Welcome Message & User Help */}
      <section className="bg-white border border-[#b7c7db] rounded-lg overflow-hidden shadow-xs">
        <div className="px-5 py-3 bg-[#0f2544] border-b border-[#1c3557] flex items-center gap-2 text-white">
          <MessageSquare className="w-4 h-4 text-[#38bdf8]" />
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Welcome Notice &amp; Help Guidance
          </h3>
        </div>
        <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
          <form onSubmit={handleSaveConfig} className="lg:col-span-2 space-y-3">
            <label className="block space-y-1">
              <span className="font-semibold text-[#1c3557]">Sign-in heading</span>
              <input
                type="text"
                value={welcomeTitle}
                onChange={(e) => setWelcomeTitle(e.target.value)}
                maxLength={120}
                required
                className="w-full px-3 py-2 border border-[#b7c7db] rounded-md bg-[#f8fafc] text-[#0a192f] focus:bg-white focus:outline-none focus:border-[#1d4ed8]"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-[#1c3557]">Guidance message for users</span>
              <textarea
                rows={3}
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                maxLength={600}
                required
                className="w-full px-3 py-2 border border-[#b7c7db] rounded-md bg-[#f8fafc] text-[#0a192f] focus:bg-white focus:outline-none focus:border-[#1d4ed8]"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-[#1c3557]">Admin contact note</span>
              <input
                type="text"
                value={contactNote}
                onChange={(e) => setContactNote(e.target.value)}
                maxLength={200}
                className="w-full px-3 py-2 border border-[#b7c7db] rounded-md bg-[#f8fafc] text-[#0a192f] focus:bg-white focus:outline-none focus:border-[#1d4ed8]"
              />
            </label>
            <button
              type="submit"
              disabled={savingConfig}
              className="px-4 py-2 font-semibold text-white bg-[#0a192f] rounded-md hover:bg-[#143058] disabled:opacity-60"
            >
              {savingConfig ? 'Saving...' : 'Save Welcome Notice'}
            </button>
          </form>

          <div className="bg-[#f4f7fb] border border-[#b7c7db] rounded-md p-4 space-y-2 text-[#1c3557]">
            <div className="font-bold text-[#0a192f]">Enabling Email &amp; Password Sign-In</div>
            <p className="leading-relaxed">
              Google Sign-In works immediately. To also allow users to sign in with an email &amp;
              password:
            </p>
            <ol className="list-decimal list-inside space-y-1 leading-relaxed">
              <li>Open the Firebase Console for this project.</li>
              <li>Go to <strong>Authentication → Sign-in method</strong>.</li>
              <li>Enable <strong>Email/Password</strong> and click <strong>Save</strong>.</li>
              <li>
                Create an access code above and send it to users — they can register with email &amp;
                password or Google and unlock the app immediately.
              </li>
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
};
