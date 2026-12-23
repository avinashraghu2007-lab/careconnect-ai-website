import { type FormEvent, useState } from 'react';
import { Bell, CheckCircle2, Info, Plus, ShieldAlert, Trash2, X } from 'lucide-react';
import type {
  AccessGrant,
  AlertCategory,
  AlertSeverity,
  HealthAlert,
  UserRole,
} from '../lib/types';

interface AlertsPageProps {
  role: UserRole;
  alerts: HealthAlert[];
  grants: AccessGrant[];
  authorizedAlerts: Record<string, HealthAlert[]>;
  onCreateAlert: (params: {
    patientId: string;
    category: AlertCategory;
    severity: AlertSeverity;
    title: string;
    message: string;
  }) => Promise<void>;
  onUpdateStatus: (patientId: string, alertId: string, status: 'acknowledged' | 'resolved') => Promise<void>;
  onDeleteAlert: (alertId: string) => Promise<void>;
}

type AlertFilter = 'all' | AlertCategory;

export function AlertsPage({
  role,
  alerts,
  grants,
  authorizedAlerts,
  onCreateAlert,
  onUpdateStatus,
  onDeleteAlert,
}: AlertsPageProps) {
  const [filter, setFilter] = useState<AlertFilter>('all');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<AlertCategory>(role === 'doctor' ? 'health' : 'notification');
  const [severity, setSeverity] = useState<AlertSeverity>('warning');
  const approvedGrants = grants.filter((g) => g.status === 'approved');
  const [targetPatientId, setTargetPatientId] = useState(approvedGrants[0]?.patientId || '');
  const [saving, setSaving] = useState(false);

  const combinedAlerts: (HealthAlert & { patientLabel?: string })[] =
    role === 'doctor'
      ? approvedGrants.flatMap((g) =>
          (authorizedAlerts[g.patientId] || []).map((a) => ({
            ...a,
            patientLabel: g.patientName,
          }))
        )
      : alerts;

  const filtered = combinedAlerts.filter((a) => (filter === 'all' ? true : a.category === filter));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (role === 'doctor' && !targetPatientId && !approvedGrants[0]?.patientId) return;
    setSaving(true);
    try {
      await onCreateAlert({
        patientId: role === 'doctor' ? targetPatientId || approvedGrants[0].patientId : '',
        category,
        severity,
        title,
        message,
      });
      setTitle('');
      setMessage('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B172A]">Alerts &amp; Notifications</h2>
          <p className="text-sm text-slate-600 mt-1">
            Review health alerts, emergency records, reminders, and family contact logs.
          </p>
        </div>
        {(role === 'patient' || approvedGrants.length > 0) && (
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {role === 'doctor' ? 'Send Care Advisory' : 'Add Alert Note'}
          </button>
        )}
      </div>

      {/* Honest Delivery Notice */}
      <div className="bg-cyan-50/70 border border-cyan-200 rounded-2xl p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-[#0891B2] shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
          Alerts and family contact notifications are stored securely{' '}
          <strong className="text-[#0B172A]">inside Care Connect AI only</strong>. External SMS,
          WhatsApp, or phone call delivery requires connecting a third-party messaging service — no
          external emergency message is automatically transmitted.
        </p>
      </div>

      {showForm && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-lg font-bold text-[#0B172A]">
              {role === 'doctor' ? 'Issue Patient Care Advisory' : 'Create Alert or Reminder'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {role === 'doctor' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Authorized Patient
                  </label>
                  <select
                    value={targetPatientId || approvedGrants[0]?.patientId || ''}
                    onChange={(e) => setTargetPatientId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {approvedGrants.map((g) => (
                      <option key={g.patientId} value={g.patientId}>
                        {g.patientName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AlertCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="health">Health Alert</option>
                  <option value="emergency">Emergency Alert</option>
                  <option value="notification">Important Notification</option>
                  <option value="family">Family Contact Log</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Severity</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as AlertSeverity)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Recheck blood pressure this evening"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Details</label>
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Additional context or care guidance..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#0B172A] text-white text-sm font-semibold hover:bg-[#11223D] disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Alert'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        {[
          { id: 'all' as AlertFilter, label: 'All' },
          { id: 'health' as AlertFilter, label: 'Health Alerts' },
          { id: 'emergency' as AlertFilter, label: 'Emergency Alerts' },
          { id: 'notification' as AlertFilter, label: 'Notifications' },
          { id: 'family' as AlertFilter, label: 'Family Contacts' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              filter === tab.id
                ? 'bg-white text-[#0B172A] shadow-sm'
                : 'text-slate-600 hover:text-[#0B172A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Alert List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <Bell className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#0B172A]">No alerts in this category</p>
          <p className="text-xs text-slate-500 mt-1">
            Abnormal manual vital readings automatically generate alerts here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((a) => {
            const isCritical = a.severity === 'critical';
            const isWarning = a.severity === 'warning';
            return (
              <div
                key={a.id}
                className={`bg-white border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                  isCritical
                    ? 'border-rose-200'
                    : isWarning
                      ? 'border-amber-200'
                      : 'border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isCritical
                        ? 'bg-rose-50 text-rose-600'
                        : isWarning
                          ? 'bg-amber-50 text-amber-600'
                          : 'bg-cyan-50 text-[#0891B2]'
                    }`}
                  >
                    {isCritical ? (
                      <ShieldAlert className="w-4 h-4" />
                    ) : a.status === 'resolved' ? (
                      <CheckCircle2 className="w-4 h-4 text-teal-600" />
                    ) : (
                      <Bell className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                      <span
                        className={`font-semibold capitalize ${
                          isCritical
                            ? 'text-rose-700'
                            : isWarning
                              ? 'text-amber-700'
                              : 'text-[#0891B2]'
                        }`}
                      >
                        {a.severity}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{a.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{a.status}</span>
                      {a.patientLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-700">{a.patientLabel}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-base font-semibold text-[#0B172A]">
                      {a.title}
                    </h3>
                    {a.message && (
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">{a.message}</p>
                    )}
                  </div>
                </div>

                {role === 'patient' && (
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                    {a.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => void onUpdateStatus(a.ownerId, a.id, 'acknowledged')}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        Acknowledge
                      </button>
                    )}
                    {a.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() => void onUpdateStatus(a.ownerId, a.id, 'resolved')}
                        className="px-3 py-1.5 rounded-lg bg-[#0D9488] text-white text-xs font-medium hover:bg-teal-700 whitespace-nowrap"
                      >
                        Resolve
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void onDeleteAlert(a.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                      aria-label="Delete alert"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
