import {
  Activity,
  ArrowRight,
  Bell,
  Bot,
  Calendar,
  FileText,
  ShieldAlert,
  Stethoscope,
  Users,
} from 'lucide-react';
import type {
  AccessGrant,
  Appointment,
  HealthAlert,
  HealthReading,
  MedicalReport,
  NavSection,
  PatientProfile,
} from '../lib/types';
import { formatDateTime } from '../lib/vitals';

interface PatientDashboardProps {
  profile: PatientProfile;
  readings: HealthReading[];
  alerts: HealthAlert[];
  appointments: Appointment[];
  reports: MedicalReport[];
  grants: AccessGrant[];
  onNavigate: (section: NavSection) => void;
  onSeedSamples: () => Promise<void>;
  seeding: boolean;
}

export function PatientDashboard({
  profile,
  readings,
  alerts,
  appointments,
  reports,
  grants,
  onNavigate,
  onSeedSamples,
  seeding,
}: PatientDashboardProps) {
  const latest = readings[0] ?? null;
  const activeAlerts = alerts.filter((a) => a.status === 'active');
  const upcomingAppointments = appointments.filter(
    (a) => a.status === 'pending' || a.status === 'confirmed'
  );
  const approvedDoctors = grants.filter((g) => g.status === 'approved').length;

  const firstName = profile.fullName.split(' ')[0] || profile.fullName;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="bg-[#0B172A] text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-cyan-300 mb-1.5">
            Patient Dashboard · Blood Group {profile.bloodGroup}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Welcome back, {firstName}
          </h2>
          <p className="text-sm text-slate-300 mt-2 max-w-[60ch] leading-relaxed">
            {profile.currentProblem
              ? `Current focus: ${profile.currentProblem}`
              : 'Log your daily vital signs, track family emergency contacts, or ask the AI Health Assistant about any new symptoms.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('readings')}
            className="px-4 py-2.5 rounded-xl bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] transition-colors whitespace-nowrap"
          >
            Log Health Reading
          </button>
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-medium hover:bg-white/15 transition-colors whitespace-nowrap"
          >
            <Bot className="w-4 h-4 text-cyan-300" />
            Chat with AI
          </button>
        </div>
      </section>

      {/* Primary KPI Overview */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Health Readings</p>
          <p className="font-display text-3xl font-bold text-[#0B172A] tabular-nums mt-2">
            {readings.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {latest ? `Latest: ${formatDateTime(latest.recordedAt).split(',')[0]}` : 'No entries yet'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Active Alerts</p>
          <p
            className={`font-display text-3xl font-bold tabular-nums mt-2 ${
              activeAlerts.length > 0 ? 'text-rose-600' : 'text-[#0B172A]'
            }`}
          >
            {activeAlerts.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {activeAlerts.length > 0 ? 'Review under Alerts' : 'All alerts resolved'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Upcoming Appointments</p>
          <p className="font-display text-3xl font-bold text-[#0B172A] tabular-nums mt-2">
            {upcomingAppointments.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {upcomingAppointments[0]
              ? `${upcomingAppointments[0].date} · ${upcomingAppointments[0].time}`
              : 'None scheduled'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Authorized Doctors</p>
          <p className="font-display text-3xl font-bold text-[#0D9488] tabular-nums mt-2">
            {approvedDoctors}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {reports.length} medical report{reports.length === 1 ? '' : 's'} saved
          </p>
        </div>
      </section>

      {/* Latest Vitals Strip + AI Assistant Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0B172A]">Health Overview</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {latest
                  ? `Manually entered on ${formatDateTime(latest.recordedAt)}`
                  : 'No vital readings logged yet'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('readings')}
              className="text-xs font-semibold text-[#0891B2] hover:underline whitespace-nowrap shrink-0"
            >
              View charts
            </button>
          </div>

          {latest ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5 pt-2 flex-1">
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs text-slate-500">Blood Pressure</p>
                <p className="font-mono text-xl font-semibold text-[#0B172A] tabular-nums mt-1">
                  {latest.systolic}/{latest.diastolic}
                  <span className="text-xs font-sans font-normal text-slate-500 ml-1">mmHg</span>
                </p>
              </div>
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs text-slate-500">Heart Rate</p>
                <p className="font-mono text-xl font-semibold text-[#0B172A] tabular-nums mt-1">
                  {latest.heartRate}
                  <span className="text-xs font-sans font-normal text-slate-500 ml-1">bpm</span>
                </p>
              </div>
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs text-slate-500">Temperature</p>
                <p className="font-mono text-xl font-semibold text-[#0B172A] tabular-nums mt-1">
                  {latest.temperatureF.toFixed(1)}
                  <span className="text-xs font-sans font-normal text-slate-500 ml-1">°F</span>
                </p>
              </div>
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs text-slate-500">Blood Oxygen</p>
                <p className="font-mono text-xl font-semibold text-[#0D9488] tabular-nums mt-1">
                  {latest.spo2}
                  <span className="text-xs font-sans font-normal text-slate-500 ml-1">% SpO2</span>
                </p>
              </div>
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs text-slate-500">Blood Sugar</p>
                <p className="font-mono text-xl font-semibold text-[#0B172A] tabular-nums mt-1">
                  {latest.bloodSugar}
                  <span className="text-xs font-sans font-normal text-slate-500 ml-1">mg/dL</span>
                </p>
              </div>
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs text-slate-500">Reading Status</p>
                <p
                  className={`text-sm font-semibold mt-1.5 ${
                    latest.hasWarning ? 'text-amber-700' : 'text-teal-700'
                  }`}
                >
                  {latest.hasWarning ? 'Outside typical range' : 'Within typical range'}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-start justify-center py-4">
              <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                Start tracking your blood pressure, heart rate, temperature, oxygen saturation, and
                blood sugar. You can enter a reading manually or load 6 sample baseline entries for
                testing charts.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('readings')}
                  className="px-4 py-2 rounded-lg bg-[#0891B2] text-white text-sm font-medium hover:bg-[#0E7490] transition-colors"
                >
                  Log First Reading
                </button>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void onSeedSamples()}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:border-[#0B172A] disabled:opacity-60 transition-colors"
                >
                  {seeding ? 'Loading samples...' : 'Load Sample Readings'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* AI Health Assistant Promo Card */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#0B172A] to-[#112A46] text-white rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center mb-4">
              <Bot className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-bold mb-2">AI Health Assistant</h3>
            <p className="text-sm text-slate-300 leading-relaxed mb-5">
              Describe how you feel in everyday language. The assistant asks targeted follow-up
              questions tailored to your specific symptoms before sharing guidance and next steps.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#06B6D4] text-[#07101F] text-sm font-semibold hover:bg-cyan-300 transition-colors"
          >
            Start Symptom Conversation
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Activity, Alerts & Appointments */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Activity */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-bold text-[#0B172A]">
              Recent Health Activity
            </h3>
            <Activity className="w-4 h-4 text-[#0891B2]" />
          </div>
          {readings.length === 0 ? (
            <p className="text-sm text-slate-500">No logged readings yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {readings.slice(0, 4).map((r) => (
                <li key={r.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-mono font-medium text-[#0B172A] tabular-nums">
                      {r.systolic}/{r.diastolic} mmHg
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {r.heartRate} bpm · {r.spo2}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Manually entered · {formatDateTime(r.recordedAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Active Alerts */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-bold text-[#0B172A]">Active Alerts</h3>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="text-xs font-semibold text-[#0891B2] hover:underline"
            >
              Manage
            </button>
          </div>
          {activeAlerts.length === 0 ? (
            <p className="text-sm text-slate-500">No active alerts right now.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activeAlerts.slice(0, 4).map((a) => (
                <li key={a.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm font-medium text-[#0B172A]">{a.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {a.severity === 'critical' ? 'Critical' : a.severity === 'warning' ? 'Warning' : 'Notice'} · {a.category}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Upcoming Appointments */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-bold text-[#0B172A]">
              Upcoming Appointments
            </h3>
            <Calendar className="w-4 h-4 text-[#0D9488]" />
          </div>
          {upcomingAppointments.length === 0 ? (
            <div>
              <p className="text-sm text-slate-500 mb-3">No upcoming appointments booked.</p>
              <button
                type="button"
                onClick={() => onNavigate('doctors')}
                className="text-xs font-semibold text-[#0891B2] hover:underline"
              >
                Browse doctors to book
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingAppointments.slice(0, 4).map((apt) => (
                <li key={apt.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm font-medium text-[#0B172A]">{apt.doctorName}</p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {apt.date} · {apt.time} · {apt.status}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Quick Action Cards */}
      <section>
        <h3 className="font-display text-base font-bold text-[#0B172A] mb-3">Quick Actions</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { id: 'doctors' as NavSection, label: 'Find Doctors', desc: 'Share records & book', icon: Stethoscope },
            { id: 'family' as NavSection, label: 'Family Members', desc: 'Manage care contacts', icon: Users },
            { id: 'reports' as NavSection, label: 'Health Reports', desc: 'Download PDF or CSV', icon: FileText },
            { id: 'emergency' as NavSection, label: 'Emergency Test', desc: 'Review contacts & help', icon: ShieldAlert },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="text-left bg-white border border-slate-200 rounded-2xl p-4 hover:border-[#0891B2] transition-colors group"
              >
                <Icon className="w-5 h-5 text-[#0891B2] mb-2.5 group-hover:scale-105 transition-transform" />
                <p className="text-sm font-semibold text-[#0B172A]">{item.label}</p>
                <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Subtle emergency contact readiness line */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <Bell className="w-3.5 h-3.5 text-slate-400" />
          <span>
            Emergency contact on file: <strong className="text-slate-700">{profile.emergencyContactName || 'Not set'}</strong>
            {profile.emergencyContactPhone ? ` · ${profile.emergencyContactPhone}` : ''}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="text-[#0891B2] font-medium hover:underline self-start sm:self-auto"
        >
          Update contact in Settings
        </button>
      </section>
    </div>
  );
}
