import { useState } from 'react';
import { Bell, Download, Lock, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import type { DoctorProfileInput, PatientProfileInput } from '../lib/firestoreApi';
import type {
  DoctorPrivate,
  DoctorPublic,
  PatientProfile,
  UserAccount,
} from '../lib/types';
import { DoctorRegistration } from './DoctorRegistration';
import { PatientRegistration } from './PatientRegistration';

interface SettingsPageProps {
  account: UserAccount;
  patientProfile: PatientProfile | null;
  doctorPublic: DoctorPublic | null;
  doctorPrivate: DoctorPrivate | null;
  savingProfile: boolean;
  onSavePatientProfile: (input: PatientProfileInput) => Promise<void>;
  onSaveDoctorProfile: (input: DoctorProfileInput) => Promise<void>;
  onSavePreferences: (
    prefs: Pick<
      UserAccount,
      | 'notifyThresholdAlerts'
      | 'notifyAppointments'
      | 'notifyFamilyLog'
      | 'shareVitalsWithAI'
      | 'defaultDoctorVisibility'
    >
  ) => Promise<void>;
  onExportPersonalData: () => void;
  onLogout: () => void;
}

type SettingsTab = 'profile' | 'security' | 'notifications' | 'privacy';

export function SettingsPage({
  account,
  patientProfile,
  doctorPublic,
  doctorPrivate,
  savingProfile,
  onSavePatientProfile,
  onSaveDoctorProfile,
  onSavePreferences,
  onExportPersonalData,
  onLogout,
}: SettingsPageProps) {
  const [tab, setTab] = useState<SettingsTab>('profile');
  const [prefs, setPrefs] = useState({
    notifyThresholdAlerts: account.notifyThresholdAlerts,
    notifyAppointments: account.notifyAppointments,
    notifyFamilyLog: account.notifyFamilyLog,
    shareVitalsWithAI: account.shareVitalsWithAI,
    defaultDoctorVisibility: account.defaultDoctorVisibility,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  const handleSavePrefs = async () => {
    setSavingPrefs(true);
    try {
      await onSavePreferences(prefs);
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B172A]">Settings</h2>
          <p className="text-sm text-slate-600 mt-1">
            Manage your profile, sign-in security, notification preferences, and privacy controls.
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-rose-200 text-rose-700 text-sm font-semibold hover:bg-rose-50 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        {[
          { id: 'profile' as SettingsTab, label: 'Profile Settings', icon: UserRound },
          { id: 'security' as SettingsTab, label: 'Password & Security', icon: Lock },
          { id: 'notifications' as SettingsTab, label: 'Notifications', icon: Bell },
          { id: 'privacy' as SettingsTab, label: 'Privacy Settings', icon: ShieldCheck },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-white text-[#0B172A] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B172A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        {tab === 'profile' && (
          account.role === 'patient' ? (
            <PatientRegistration
              embedded
              defaultName={account.fullName}
              defaultEmail={account.email}
              existing={patientProfile}
              saving={savingProfile}
              onSubmit={onSavePatientProfile}
            />
          ) : (
            <DoctorRegistration
              embedded
              defaultName={account.fullName}
              defaultEmail={account.email}
              existingPublic={doctorPublic}
              existingPrivate={doctorPrivate}
              saving={savingProfile}
              onSubmit={onSaveDoctorProfile}
            />
          )
        )}

        {tab === 'security' && (
          <div className="max-w-xl space-y-5">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0B172A] mb-1">
                Account Sign-In &amp; Password Management
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {account.email
                  ? `Your Care Connect AI account is signed in through Google (${account.email}). Because authentication is managed securely by your Google Account, password changes, two-factor authentication, and active device reviews are controlled directly from Google Account Security rather than stored here.`
                  : 'Your Care Connect AI account is signed in through verified Phone Number OTP authentication. No separate password is stored in Care Connect AI.'}
              </p>
            </div>
            <div className="border-t border-slate-100 pt-4 space-y-2 text-sm text-slate-700">
              <p>
                Assigned role: <strong className="capitalize text-[#0B172A]">{account.role}</strong>{' '}
                (locked for role-based access safety)
              </p>
              <p>
                Session status:{' '}
                {account.email ? 'Verified Google sign-in active' : 'Verified phone OTP sign-in active'}
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B172A] text-white text-sm font-semibold hover:bg-[#11223D]"
              >
                <LogOut className="w-4 h-4" />
                Sign Out of This Session
              </button>
            </div>
          </div>
        )}

        {tab === 'notifications' && (
          <div className="max-w-xl space-y-5">
            <h3 className="font-display text-lg font-bold text-[#0B172A]">
              Notification Preferences
            </h3>
            <div className="space-y-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.notifyThresholdAlerts}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, notifyThresholdAlerts: e.target.checked }))
                  }
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-[#0891B2]"
                />
                <span>
                  <span className="block text-sm font-medium text-[#0B172A]">
                    Vital threshold alerts
                  </span>
                  <span className="block text-xs text-slate-500">
                    Automatically log an in-app alert when a manual reading falls outside typical
                    ranges.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.notifyAppointments}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, notifyAppointments: e.target.checked }))
                  }
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-[#0891B2]"
                />
                <span>
                  <span className="block text-sm font-medium text-[#0B172A]">
                    Appointment updates
                  </span>
                  <span className="block text-xs text-slate-500">
                    Track booking confirmations and status changes inside your dashboard.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.notifyFamilyLog}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, notifyFamilyLog: e.target.checked }))
                  }
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-[#0891B2]"
                />
                <span>
                  <span className="block text-sm font-medium text-[#0B172A]">
                    Family contact event log
                  </span>
                  <span className="block text-xs text-slate-500">
                    Record emergency test checks under Alerts (in-app only; no external SMS).
                  </span>
                </span>
              </label>
            </div>
            <button
              type="button"
              disabled={savingPrefs}
              onClick={() => void handleSavePrefs()}
              className="px-5 py-2.5 rounded-xl bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] disabled:opacity-60"
            >
              {savingPrefs ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        )}

        {tab === 'privacy' && (
          <div className="max-w-xl space-y-5">
            <h3 className="font-display text-lg font-bold text-[#0B172A]">Privacy &amp; Data</h3>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.shareVitalsWithAI}
                onChange={(e) =>
                  setPrefs((p) => ({ ...p, shareVitalsWithAI: e.target.checked }))
                }
                className="mt-1 w-4 h-4 rounded border-slate-300 text-[#0891B2]"
              />
              <span>
                <span className="block text-sm font-medium text-[#0B172A]">
                  Allow optional vitals context in AI Health Assistant
                </span>
                <span className="block text-xs text-slate-500">
                  Pre-selects sharing your latest manual readings when asking symptom questions.
                </span>
              </span>
            </label>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Default Record Visibility
              </label>
              <select
                value={prefs.defaultDoctorVisibility}
                onChange={(e) =>
                  setPrefs((p) => ({
                    ...p,
                    defaultDoctorVisibility: e.target.value as 'consent_only' | 'directory_hidden',
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="consent_only">Consent only — approved doctors only</option>
                <option value="directory_hidden">Maximum privacy — hidden unless shared</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                disabled={savingPrefs}
                onClick={() => void handleSavePrefs()}
                className="px-5 py-2.5 rounded-xl bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] disabled:opacity-60"
              >
                {savingPrefs ? 'Saving...' : 'Save Privacy Settings'}
              </button>
              <button
                type="button"
                onClick={onExportPersonalData}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:border-[#0B172A]"
              >
                <Download className="w-4 h-4" />
                Export My Data (JSON)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
