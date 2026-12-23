import {
  ArrowRight,
  Calendar,
  Check,
  FileText,
  MapPin,
  ShieldCheck,
  Siren,
  UserRound,
  X,
} from 'lucide-react';
import type {
  AccessGrant,
  Appointment,
  DoctorPrivate,
  DoctorPublic,
  EmergencyAlertRequest,
  EmergencyAlertStatus,
  HealthAlert,
  MedicalReport,
  NavSection,
} from '../lib/types';
import { DOCTOR_AVATAR_IMAGE, formatDateTime } from '../lib/vitals';

interface DoctorDashboardProps {
  doctorPublic: DoctorPublic;
  doctorPrivate: DoctorPrivate | null;
  grants: AccessGrant[];
  appointments: Appointment[];
  authorizedAlerts: HealthAlert[];
  authorizedReports: MedicalReport[];
  emergencyAlerts: EmergencyAlertRequest[];
  onUpdateEmergencyStatus: (
    alert: EmergencyAlertRequest,
    status: EmergencyAlertStatus,
    responderNote: string
  ) => Promise<void>;
  onRespondGrant: (grant: AccessGrant, status: 'approved' | 'declined') => Promise<void>;
  onUpdateAppointment: (
    apt: Appointment,
    status: 'confirmed' | 'completed' | 'cancelled'
  ) => Promise<void>;
  onOpenPatient: (patientId: string) => void;
  onNavigate: (section: NavSection) => void;
}

export function DoctorDashboard({
  doctorPublic,
  doctorPrivate,
  grants,
  appointments,
  authorizedAlerts,
  authorizedReports,
  emergencyAlerts,
  onUpdateEmergencyStatus,
  onRespondGrant,
  onUpdateAppointment,
  onOpenPatient,
  onNavigate,
}: DoctorDashboardProps) {
  const approvedGrants = grants.filter((g) => g.status === 'approved');
  const pendingGrants = grants.filter((g) => g.status === 'pending' && g.requestedBy === 'patient');
  const activeAppointments = appointments.filter(
    (a) => a.status === 'pending' || a.status === 'confirmed'
  );
  const activeAlerts = authorizedAlerts.filter((a) => a.status === 'active');
  const activeSosAlerts = emergencyAlerts.filter((a) => a.status !== 'resolved');

  return (
    <div className="space-y-6">
      {/* Doctor Profile Header */}
      <section className="bg-[#0B172A] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border border-white/15 bg-[#11223D] shrink-0">
            <img
              src={DOCTOR_AVATAR_IMAGE}
              alt={doctorPublic.fullName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <p className="text-xs font-medium text-cyan-300 mb-1">
              {doctorPublic.specialization} · {doctorPublic.hospital}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {doctorPublic.fullName}
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              {doctorPublic.qualification} · {doctorPublic.yearsExperience} yrs experience ·{' '}
              {doctorPublic.availability}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('patients')}
            className="px-4 py-2.5 rounded-xl bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] transition-colors whitespace-nowrap"
          >
            View Authorized Patients
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-medium hover:bg-white/15 transition-colors whitespace-nowrap"
          >
            Edit Profile
          </button>
        </div>
      </section>

      {/* Metrics Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Authorized Patients</p>
          <p className="font-display text-3xl font-bold text-[#0B172A] tabular-nums mt-2">
            {approvedGrants.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">With approved consent</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Pending Requests</p>
          <p className="font-display text-3xl font-bold text-[#0891B2] tabular-nums mt-2">
            {pendingGrants.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Awaiting review</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Upcoming Appointments</p>
          <p className="font-display text-3xl font-bold text-[#0B172A] tabular-nums mt-2">
            {activeAppointments.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Scheduled consultations</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Patient Alerts</p>
          <p
            className={`font-display text-3xl font-bold tabular-nums mt-2 ${
              activeAlerts.length > 0 ? 'text-rose-600' : 'text-[#0B172A]'
            }`}
          >
            {activeAlerts.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">From authorized patients</p>
        </div>
      </section>

      {/* Incoming Live Emergency SOS Alerts */}
      {activeSosAlerts.length > 0 && (
        <section className="bg-white border border-rose-300 rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-rose-600">
              <Siren className="w-5 h-5" />
              <h3 className="font-display text-lg font-bold text-[#0B172A]">
                Incoming Emergency Alerts ({activeSosAlerts.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('emergency')}
              className="text-xs font-semibold text-[#0891B2] hover:underline self-start sm:self-auto"
            >
              Open Full Emergency History
            </button>
          </div>

          <div className="space-y-3">
            {activeSosAlerts.slice(0, 4).map((sos) => (
              <div
                key={sos.id}
                className="p-4 rounded-xl bg-rose-50/50 border border-rose-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="space-y-1 text-xs">
                  <p className="text-sm font-bold text-[#0B172A]">
                    {sos.emergencyType} — {sos.patientName}{' '}
                    <span className="font-normal text-slate-600">({sos.bloodGroup})</span>
                  </p>
                  <p className="text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>{formatDateTime(sos.triggeredAtIso)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{sos.patientPhone || 'No phone'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-rose-600" />
                      {sos.locationSource === 'gps' && sos.latitude !== null && sos.longitude !== null
                        ? `${sos.latitude.toFixed(4)}, ${sos.longitude.toFixed(4)}`
                        : sos.manualLocation}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={sos.status}
                    onChange={(e) =>
                      void onUpdateEmergencyStatus(
                        sos,
                        e.target.value as EmergencyAlertStatus,
                        sos.responderNote || ''
                      )
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0B172A]"
                  >
                    <option value="pending">Pending</option>
                    <option value="acknowledged">Acknowledged</option>
                    <option value="in_progress">Response in Progress</option>
                    <option value="resolved">Resolved</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => onNavigate('emergency')}
                    className="px-3 py-1.5 rounded-lg bg-[#0B172A] text-white text-xs font-semibold hover:bg-[#11223D]"
                  >
                    Manage
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Split: Patient Requests & Authorized Roster */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-lg font-bold text-[#0B172A]">Patient Requests</h3>
            <span className="text-xs text-slate-500 tabular-nums">{pendingGrants.length} open</span>
          </div>
          {pendingGrants.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 leading-relaxed">
              No pending patient consultation requests. When a patient selects your profile from
              the Doctors directory and shares their records, their request will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pendingGrants.map((g) => (
                <li key={g.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#0B172A]">{g.patientName}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {g.reason || 'Requested consultation and record review'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onRespondGrant(g, 'approved')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D9488] text-white text-xs font-medium hover:bg-teal-700 transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => void onRespondGrant(g, 'declined')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      Decline
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-lg font-bold text-[#0B172A]">
              Authorized Patient History
            </h3>
            <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
          </div>
          {approvedGrants.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 leading-relaxed">
              No patients have granted active record access yet. Doctors can only view profiles,
              readings, alerts, and reports after explicit patient consent.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {approvedGrants.map((g) => (
                <li key={g.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-cyan-50 text-[#0891B2] flex items-center justify-center shrink-0">
                      <UserRound className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0B172A] truncate">
                        {g.patientName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        Consent approved · {g.reason || 'Ongoing care'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPatient(g.patientId)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0891B2] hover:underline shrink-0"
                  >
                    Open Chart
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Appointments Management */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#0891B2]" />
            <h3 className="font-display text-lg font-bold text-[#0B172A]">Appointment Management</h3>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {appointments.length} total
          </span>
        </div>

        {appointments.length === 0 ? (
          <p className="text-sm text-slate-500 py-3">
            No appointments scheduled yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 font-medium">
                  <th className="py-2.5 pr-4">Patient</th>
                  <th className="py-2.5 pr-4">Date &amp; Time</th>
                  <th className="py-2.5 pr-4">Mode</th>
                  <th className="py-2.5 pr-4">Reason</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.map((apt) => (
                  <tr key={apt.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-medium text-[#0B172A]">{apt.patientName}</td>
                    <td className="py-3 pr-4 font-mono text-xs tabular-nums text-slate-600">
                      {apt.date} · {apt.time}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 capitalize">
                      {apt.mode.replace('_', ' ')}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 max-w-xs truncate">{apt.reason}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`text-xs font-semibold capitalize ${
                          apt.status === 'confirmed'
                            ? 'text-teal-700'
                            : apt.status === 'pending'
                              ? 'text-amber-700'
                              : apt.status === 'completed'
                                ? 'text-slate-600'
                                : 'text-rose-600'
                        }`}
                      >
                        {apt.status}
                      </span>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      {apt.status === 'pending' && (
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => void onUpdateAppointment(apt, 'confirmed')}
                            className="text-xs font-semibold text-teal-700 hover:underline"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => void onUpdateAppointment(apt, 'cancelled')}
                            className="text-xs font-semibold text-rose-600 hover:underline"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                      {apt.status === 'confirmed' && (
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => void onUpdateAppointment(apt, 'completed')}
                            className="text-xs font-semibold text-[#0891B2] hover:underline"
                          >
                            Mark Completed
                          </button>
                          <button
                            type="button"
                            onClick={() => void onUpdateAppointment(apt, 'cancelled')}
                            className="text-xs font-semibold text-rose-600 hover:underline"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                      {(apt.status === 'completed' || apt.status === 'cancelled') && (
                        <span className="text-xs text-slate-400">Closed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bottom Split: Patient Alerts & Reports + Private Contact */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-bold text-[#0B172A]">
              Authorized Patient Alerts
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="text-xs font-semibold text-[#0891B2] hover:underline"
            >
              Open Alerts
            </button>
          </div>
          {authorizedAlerts.length === 0 ? (
            <p className="text-sm text-slate-500">No alerts reported across authorized patients.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {authorizedAlerts.slice(0, 4).map((a) => (
                <li key={a.id} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-sm font-medium text-[#0B172A]">{a.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {a.severity} · {a.category} · {a.status}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0D9488]" />
              <h3 className="font-display text-base font-bold text-[#0B172A]">
                Recent Medical Reports
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-[#0891B2] hover:underline"
            >
              Open Reports
            </button>
          </div>
          {authorizedReports.length === 0 ? (
            <p className="text-sm text-slate-500">No medical reports shared yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {authorizedReports.slice(0, 4).map((r) => (
                <li key={r.id} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-sm font-medium text-[#0B172A]">{r.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {r.recordedDate} · {r.authorName} ({r.authorRole})
                  </p>
                </li>
              ))}
            </ul>
          )}
          {doctorPrivate && (
            <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
              Private contact on file: {doctorPrivate.email} · {doctorPrivate.phone}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
