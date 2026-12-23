import { type FormEvent, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, Download, Plus, Trash2 } from 'lucide-react';
import type { AccessGrant, HealthReading, UserRole } from '../lib/types';
import { evaluateReading, exportReadingsCsv, formatDateTime, formatShortDate } from '../lib/vitals';

interface HealthReadingsPageProps {
  role: UserRole;
  patientName: string;
  readings: HealthReading[];
  grants: AccessGrant[];
  authorizedReadings: Record<string, HealthReading[]>;
  selectedPatientId: string | null;
  onSelectPatient: (id: string | null) => void;
  onAddReading: (input: {
    recordedAt: string;
    systolic: number;
    diastolic: number;
    heartRate: number;
    temperatureF: number;
    spo2: number;
    bloodSugar: number;
    notes: string;
  }) => Promise<void>;
  onDeleteReading: (id: string) => Promise<void>;
  onSeedSamples: () => Promise<void>;
  seeding: boolean;
}

type ChartMetric = 'bp' | 'hr_spo2' | 'sugar_temp';

export function HealthReadingsPage({
  role,
  patientName,
  readings,
  grants,
  authorizedReadings,
  selectedPatientId,
  onSelectPatient,
  onAddReading,
  onDeleteReading,
  onSeedSamples,
  seeding,
}: HealthReadingsPageProps) {
  const approvedGrants = grants.filter((g) => g.status === 'approved');
  const activeDoctorPatientId =
    role === 'doctor'
      ? selectedPatientId && approvedGrants.some((g) => g.patientId === selectedPatientId)
        ? selectedPatientId
        : approvedGrants[0]?.patientId ?? null
      : null;

  const displayReadings =
    role === 'doctor'
      ? activeDoctorPatientId
        ? authorizedReadings[activeDoctorPatientId] || []
        : []
      : readings;

  const displayPatientName =
    role === 'doctor'
      ? approvedGrants.find((g) => g.patientId === activeDoctorPatientId)?.patientName || 'Patient'
      : patientName;

  const [chartMetric, setChartMetric] = useState<ChartMetric>('bp');
  const [showForm, setShowForm] = useState(role === 'patient');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [recordedAt, setRecordedAt] = useState(() =>
    new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  );
  const [systolic, setSystolic] = useState('120');
  const [diastolic, setDiastolic] = useState('80');
  const [heartRate, setHeartRate] = useState('72');
  const [temperatureF, setTemperatureF] = useState('98.6');
  const [spo2, setSpo2] = useState('98');
  const [bloodSugar, setBloodSugar] = useState('100');
  const [notes, setNotes] = useState('');

  const chartData = useMemo(
    () =>
      [...displayReadings]
        .reverse()
        .map((r) => ({
          label: formatShortDate(r.recordedAt),
          systolic: r.systolic,
          diastolic: r.diastolic,
          heartRate: r.heartRate,
          spo2: r.spo2,
          bloodSugar: r.bloodSugar,
          temperatureF: r.temperatureF,
        })),
    [displayReadings]
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const s = Number(systolic);
    const d = Number(diastolic);
    const hr = Number(heartRate);
    const t = Number(temperatureF);
    const o2 = Number(spo2);
    const bs = Number(bloodSugar);

    if (!s || s < 40 || s > 300 || !d || d < 20 || d > 200) {
      setError('Enter valid blood pressure values (systolic 40–300, diastolic 20–200 mmHg).');
      return;
    }
    if (!hr || hr < 25 || hr > 260) {
      setError('Enter a valid heart rate (25–260 bpm).');
      return;
    }
    if (!t || t < 85 || t > 115) {
      setError('Enter a valid body temperature (85–115 °F).');
      return;
    }
    if (!o2 || o2 < 50 || o2 > 100) {
      setError('Enter a valid blood oxygen SpO2 (50–100%).');
      return;
    }
    if (!bs || bs < 20 || bs > 700) {
      setError('Enter a valid blood sugar value (20–700 mg/dL).');
      return;
    }

    const parsedDate = recordedAt ? new Date(recordedAt) : null;
    if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
      setError('Enter a valid date and time for the reading.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onAddReading({
        recordedAt: parsedDate.toISOString(),
        systolic: s,
        diastolic: d,
        heartRate: hr,
        temperatureF: t,
        spo2: o2,
        bloodSugar: bs,
        notes,
      });
      setNotes('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B172A]">Health Readings</h2>
          <p className="text-sm text-slate-600 mt-1">
            All vital entries displayed here are{' '}
            <strong className="text-[#0B172A]">manually entered</strong> by the patient (no live
            wearable sensor connected).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {role === 'doctor' && approvedGrants.length > 0 && (
            <select
              value={activeDoctorPatientId || ''}
              onChange={(e) => onSelectPatient(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-[#0B172A]"
            >
              {approvedGrants.map((g) => (
                <option key={g.patientId} value={g.patientId}>
                  {g.patientName}
                </option>
              ))}
            </select>
          )}
          {displayReadings.length > 0 && (
            <button
              type="button"
              onClick={() => exportReadingsCsv(displayReadings, displayPatientName)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:border-[#0B172A] transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          )}
          {role === 'patient' && (
            <button
              type="button"
              onClick={() => setShowForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {showForm ? 'Hide Entry Form' : 'New Reading'}
            </button>
          )}
        </div>
      </div>

      {/* Patient Manual Entry Form */}
      {role === 'patient' && showForm && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0B172A]">
                Log New Manual Reading
              </h3>
              <p className="text-xs text-slate-500">
                Source labeled automatically as: Manually Entered
              </p>
            </div>
            {readings.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void onSeedSamples()}
                className="text-xs font-semibold text-[#0891B2] hover:underline self-start sm:self-auto"
              >
                {seeding ? 'Loading...' : 'Load 6 sample entries for demo'}
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
                {error}
              </p>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Systolic (mmHg)
                </label>
                <input
                  type="number"
                  value={systolic}
                  onChange={(e) => setSystolic(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Diastolic (mmHg)
                </label>
                <input
                  type="number"
                  value={diastolic}
                  onChange={(e) => setDiastolic(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Heart Rate (bpm)
                </label>
                <input
                  type="number"
                  value={heartRate}
                  onChange={(e) => setHeartRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Temp (°F)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={temperatureF}
                  onChange={(e) => setTemperatureF(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  SpO2 (%)
                </label>
                <input
                  type="number"
                  value={spo2}
                  onChange={(e) => setSpo2(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Blood Sugar (mg/dL)
                </label>
                <input
                  type="number"
                  value={bloodSugar}
                  onChange={(e) => setBloodSugar(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Date &amp; Time Measured
                </label>
                <input
                  type="datetime-local"
                  value={recordedAt}
                  onChange={(e) => setRecordedAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Context / Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Fasting, post-meal, resting"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full px-5 py-2.5 rounded-xl bg-[#0B172A] text-white text-sm font-semibold hover:bg-[#11223D] disabled:opacity-60 transition-colors"
              >
                {saving ? 'Saving reading...' : 'Save Manual Reading'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Charts Section */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0B172A]">
              Vital Trends {role === 'doctor' && activeDoctorPatientId ? `— ${displayPatientName}` : ''}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Hover over points to inspect exact manually logged values
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
            {[
              { id: 'bp' as ChartMetric, label: 'Blood Pressure' },
              { id: 'hr_spo2' as ChartMetric, label: 'HR & SpO2' },
              { id: 'sugar_temp' as ChartMetric, label: 'Sugar & Temp' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChartMetric(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  chartMetric === tab.id
                    ? 'bg-white text-[#0B172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {chartData.length === 0 ? (
          <div className="h-[240px] flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-xl p-6">
            <Activity className="w-7 h-7 text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-600">
              {role === 'doctor' && !activeDoctorPatientId
                ? 'No authorized patient selected'
                : 'No readings available to plot yet'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {role === 'patient'
                ? 'Enter a reading above to see your vital trend chart.'
                : 'Patients must approve access before their charts appear here.'}
            </p>
          </div>
        ) : (
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E2E8F0',
                    fontSize: 12,
                  }}
                />
                {chartMetric === 'bp' && (
                  <>
                    <Line
                      type="monotone"
                      dataKey="systolic"
                      name="Systolic (mmHg)"
                      stroke="#0B172A"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="diastolic"
                      name="Diastolic (mmHg)"
                      stroke="#0891B2"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </>
                )}
                {chartMetric === 'hr_spo2' && (
                  <>
                    <Line
                      type="monotone"
                      dataKey="heartRate"
                      name="Heart Rate (bpm)"
                      stroke="#0891B2"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="spo2"
                      name="SpO2 (%)"
                      stroke="#0D9488"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </>
                )}
                {chartMetric === 'sugar_temp' && (
                  <>
                    <Line
                      type="monotone"
                      dataKey="bloodSugar"
                      name="Blood Sugar (mg/dL)"
                      stroke="#0B172A"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="temperatureF"
                      name="Temp (°F)"
                      stroke="#0D9488"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </>
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Readings History Table */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-lg font-bold text-[#0B172A]">Reading History</h3>
          <span className="text-xs text-slate-500 tabular-nums">
            {displayReadings.length} total entries
          </span>
        </div>

        {displayReadings.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">No reading entries recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 font-medium">
                  <th className="py-2.5 pr-4">Date &amp; Time</th>
                  <th className="py-2.5 pr-4">BP (mmHg)</th>
                  <th className="py-2.5 pr-4">HR (bpm)</th>
                  <th className="py-2.5 pr-4">Temp (°F)</th>
                  <th className="py-2.5 pr-4">SpO2 (%)</th>
                  <th className="py-2.5 pr-4">Sugar (mg/dL)</th>
                  <th className="py-2.5 pr-4">Source</th>
                  <th className="py-2.5 pr-4">Check</th>
                  {role === 'patient' && <th className="py-2.5 text-right">Remove</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayReadings.map((r) => {
                  const check = evaluateReading(r);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 whitespace-nowrap text-xs text-slate-600 tabular-nums">
                        {formatDateTime(r.recordedAt)}
                        {r.notes && (
                          <span className="block text-slate-400 truncate max-w-[180px]">
                            {r.notes}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums font-medium text-[#0B172A]">
                        {r.systolic}/{r.diastolic}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-slate-700">
                        {r.heartRate}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-slate-700">
                        {r.temperatureF.toFixed(1)}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-[#0D9488] font-medium">
                        {r.spo2}%
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-slate-700">
                        {r.bloodSugar}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">
                        Manually Entered
                      </td>
                      <td className="py-3 pr-4 text-xs whitespace-nowrap">
                        {check.hasWarning ? (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Review
                          </span>
                        ) : (
                          <span className="text-teal-700 font-medium">Within range</span>
                        )}
                      </td>
                      {role === 'patient' && (
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void onDeleteReading(r.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
                            aria-label="Delete reading"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
