import { type FormEvent, useState } from 'react';
import { Download, FileText, Plus, Printer, Trash2, X } from 'lucide-react';
import type {
  AccessGrant,
  HealthReading,
  MedicalReport,
  PatientProfile,
  ReportType,
  UserRole,
} from '../lib/types';
import { exportReadingsCsv, formatDateTime } from '../lib/vitals';

interface ReportsPageProps {
  role: UserRole;
  ownProfile: PatientProfile | null;
  ownReadings: HealthReading[];
  ownReports: MedicalReport[];
  grants: AccessGrant[];
  authorizedProfiles: Record<string, PatientProfile>;
  authorizedReadings: Record<string, HealthReading[]>;
  authorizedReports: Record<string, MedicalReport[]>;
  onCreateReport: (params: {
    patientId: string;
    title: string;
    reportType: ReportType;
    summary: string;
    recordedDate: string;
  }) => Promise<void>;
  onDeleteReport: (id: string) => Promise<void>;
}

const REPORT_LABELS: Record<ReportType, string> = {
  lab_summary: 'Lab Summary',
  prescription: 'Prescription Note',
  clinical_note: 'Clinical Note',
  imaging_summary: 'Imaging Summary',
  health_history: 'Health History',
};

export function ReportsPage({
  role,
  ownProfile,
  ownReadings,
  ownReports,
  grants,
  authorizedProfiles,
  authorizedReadings,
  authorizedReports,
  onCreateReport,
  onDeleteReport,
}: ReportsPageProps) {
  const approvedGrants = grants.filter((g) => g.status === 'approved');
  const [selectedDoctorPatient, setSelectedDoctorPatient] = useState(
    approvedGrants[0]?.patientId || ''
  );

  const activePatientId =
    role === 'doctor' ? selectedDoctorPatient || approvedGrants[0]?.patientId || '' : '';

  const profile =
    role === 'doctor' ? (activePatientId ? authorizedProfiles[activePatientId] || null : null) : ownProfile;
  const readings =
    role === 'doctor' ? (activePatientId ? authorizedReadings[activePatientId] || [] : []) : ownReadings;
  const reports =
    role === 'doctor' ? (activePatientId ? authorizedReports[activePatientId] || [] : []) : ownReports;

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [reportType, setReportType] = useState<ReportType>(
    role === 'doctor' ? 'clinical_note' : 'lab_summary'
  );
  const [recordedDate, setRecordedDate] = useState(new Date().toISOString().slice(0, 10));
  const [summary, setSummary] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) return;
    if (role === 'doctor' && !activePatientId) return;
    setSaving(true);
    try {
      await onCreateReport({
        patientId: activePatientId,
        title,
        reportType,
        summary,
        recordedDate,
      });
      setTitle('');
      setSummary('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B172A]">Reports &amp; History</h2>
          <p className="text-sm text-slate-600 mt-1">
            Review health history, reading records, and medical report notes, or download a copy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {role === 'doctor' && approvedGrants.length > 0 && (
            <select
              value={activePatientId}
              onChange={(e) => setSelectedDoctorPatient(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium"
            >
              {approvedGrants.map((g) => (
                <option key={g.patientId} value={g.patientId}>
                  {g.patientName}
                </option>
              ))}
            </select>
          )}
          {readings.length > 0 && (
            <button
              type="button"
              onClick={() => exportReadingsCsv(readings, profile?.fullName || 'patient')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:border-[#0B172A] whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Download CSV
            </button>
          )}
          {profile && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B172A] text-white text-sm font-semibold hover:bg-[#11223D] whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Print / Save PDF
            </button>
          )}
          {(role === 'patient' || activePatientId) && (
            <button
              type="button"
              onClick={() => setShowForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Report
            </button>
          )}
        </div>
      </div>

      {showForm && (
        <section className="bg-white border border-cyan-200 rounded-2xl p-6 no-print">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-lg font-bold text-[#0B172A]">
              {role === 'doctor' ? 'Add Clinical Report Note' : 'Log Medical Report Summary'}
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
              <div className="sm:col-span-1">
                <label className="block text-xs font-medium text-slate-700 mb-1">Report Type</label>
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value as ReportType)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {(Object.keys(REPORT_LABELS) as ReportType[]).map((key) => (
                    <option key={key} value={key}>
                      {REPORT_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-1">
                <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={recordedDate}
                  onChange={(e) => setRecordedDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="sm:col-span-1">
                <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Complete Blood Count Summary"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Findings / Summary *
              </label>
              <textarea
                rows={3}
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Write key observations, lab values, or follow-up instructions..."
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
                {saving ? 'Saving...' : 'Save Report'}
              </button>
            </div>
          </form>
        </section>
      )}

      {!profile ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <FileText className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#0B172A]">No authorized patient selected</p>
          <p className="text-xs text-slate-500 mt-1">
            Reports are accessible only after a patient shares their records with you.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Printable Report Header */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-semibold text-[#0891B2]">Care Connect AI · Health Report</p>
                <h3 className="font-display text-xl font-bold text-[#0B172A] mt-0.5">
                  {profile.fullName}
                </h3>
              </div>
              <p className="text-xs text-slate-500 tabular-nums">
                Generated {new Date().toLocaleDateString('en-US', { dateStyle: 'medium' })}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Age · Gender</p>
                <p className="font-medium text-[#0B172A] mt-0.5 tabular-nums">
                  {profile.age} yrs · {profile.gender}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Blood Group</p>
                <p className="font-medium text-[#0B172A] mt-0.5">{profile.bloodGroup}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Existing Conditions</p>
                <p className="text-slate-700 mt-0.5">{profile.existingConditions || 'None listed'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Current Problem</p>
                <p className="text-slate-700 mt-0.5">{profile.currentProblem || 'None listed'}</p>
              </div>
            </div>
          </section>

          {/* Medical Reports Notes */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6">
            <h3 className="font-display text-lg font-bold text-[#0B172A] mb-4">
              Medical Reports &amp; Clinical Notes ({reports.length})
            </h3>
            {reports.length === 0 ? (
              <p className="text-sm text-slate-500">No medical report summaries saved yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {reports.map((r) => (
                  <article key={r.id} className="py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500 mb-1">
                        <span className="font-medium text-[#0891B2]">
                          {REPORT_LABELS[r.reportType]}
                        </span>{' '}
                        · {r.recordedDate} · {r.authorName} ({r.authorRole})
                      </p>
                      <h4 className="font-display text-base font-semibold text-[#0B172A]">
                        {r.title}
                      </h4>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed whitespace-pre-wrap">
                        {r.summary}
                      </p>
                    </div>
                    {role === 'patient' && (
                      <button
                        type="button"
                        onClick={() => void onDeleteReport(r.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 no-print shrink-0"
                        aria-label="Delete report"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Health Reading History Table */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6">
            <h3 className="font-display text-lg font-bold text-[#0B172A] mb-4">
              Health Reading History ({readings.length})
            </h3>
            {readings.length === 0 ? (
              <p className="text-sm text-slate-500">No health readings logged yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-medium">
                      <th className="py-2 pr-3">Date &amp; Time</th>
                      <th className="py-2 pr-3">BP</th>
                      <th className="py-2 pr-3">HR</th>
                      <th className="py-2 pr-3">Temp</th>
                      <th className="py-2 pr-3">SpO2</th>
                      <th className="py-2 pr-3">Sugar</th>
                      <th className="py-2 pr-3">Source</th>
                      <th className="py-2">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {readings.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-3 font-sans text-slate-600 whitespace-nowrap">
                          {formatDateTime(r.recordedAt)}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-[#0B172A]">
                          {r.systolic}/{r.diastolic}
                        </td>
                        <td className="py-2.5 pr-3">{r.heartRate}</td>
                        <td className="py-2.5 pr-3">{r.temperatureF.toFixed(1)}°F</td>
                        <td className="py-2.5 pr-3">{r.spo2}%</td>
                        <td className="py-2.5 pr-3">{r.bloodSugar}</td>
                        <td className="py-2.5 pr-3 font-sans text-slate-500">Manual</td>
                        <td className="py-2.5 font-sans text-slate-600 max-w-xs truncate">
                          {r.notes || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
