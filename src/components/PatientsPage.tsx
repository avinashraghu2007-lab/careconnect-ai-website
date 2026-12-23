import { useState } from 'react';
import { Check, Lock, Search, ShieldCheck, ShieldOff, UserRound, X } from 'lucide-react';
import type {
  AccessGrant,
  HealthAlert,
  HealthReading,
  MedicalReport,
  PatientProfile,
  UserRole,
} from '../lib/types';
import { formatDateTime } from '../lib/vitals';

interface PatientsPageProps {
  role: UserRole;
  ownProfile: PatientProfile | null;
  grants: AccessGrant[];
  authorizedProfiles: Record<string, PatientProfile>;
  authorizedReadings: Record<string, HealthReading[]>;
  authorizedAlerts: Record<string, HealthAlert[]>;
  authorizedReports: Record<string, MedicalReport[]>;
  selectedPatientId: string | null;
  onSelectPatient: (id: string | null) => void;
  onRespondGrant: (grant: AccessGrant, status: 'approved' | 'declined' | 'revoked') => Promise<void>;
  onRevokeGrant: (grant: AccessGrant) => Promise<void>;
}

export function PatientsPage({
  role,
  ownProfile,
  grants,
  authorizedProfiles,
  authorizedReadings,
  authorizedAlerts,
  authorizedReports,
  selectedPatientId,
  onSelectPatient,
  onRespondGrant,
  onRevokeGrant,
}: PatientsPageProps) {
  const [query, setQuery] = useState('');

  if (role === 'patient') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B172A]">
            My Patient Profile &amp; Record Access
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Review your registered health history and control which doctors have permission to view
            your information.
          </p>
        </div>

        {ownProfile && (
          <section className="bg-white border border-slate-200 rounded-2xl p-6">
            <h3 className="font-display text-lg font-bold text-[#0B172A] mb-4">
              Registered Health Summary
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Full Name</p>
                <p className="font-medium text-[#0B172A] mt-0.5">{ownProfile.fullName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Age · Date of Birth</p>
                <p className="font-medium text-[#0B172A] mt-0.5 tabular-nums">
                  {ownProfile.age} yrs · {ownProfile.dateOfBirth || 'Not provided'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Gender · Blood Group</p>
                <p className="font-medium text-[#0B172A] mt-0.5">
                  {ownProfile.gender} · {ownProfile.bloodGroup}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Phone</p>
                <p className="font-medium text-[#0B172A] mt-0.5 tabular-nums">{ownProfile.phone}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Email</p>
                <p className="font-medium text-[#0B172A] mt-0.5">{ownProfile.email}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Emergency Contact</p>
                <p className="font-medium text-[#0B172A] mt-0.5">
                  {ownProfile.emergencyContactName} ({ownProfile.emergencyContactPhone})
                </p>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <p className="text-xs text-slate-500">Address</p>
                <p className="font-medium text-[#0B172A] mt-0.5">{ownProfile.address}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Existing Medical Conditions</p>
                <p className="text-slate-700 mt-0.5">{ownProfile.existingConditions || 'None listed'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Current Health Problem</p>
                <p className="text-slate-700 mt-0.5">{ownProfile.currentProblem || 'None listed'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Symptoms</p>
                <p className="text-slate-700 mt-0.5">{ownProfile.symptoms || 'None listed'}</p>
              </div>
            </div>
          </section>
        )}

        <section className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <ShieldCheck className="w-5 h-5 text-[#0D9488]" />
            <h3 className="font-display text-lg font-bold text-[#0B172A]">
              Doctor Access Permissions
            </h3>
          </div>
          {grants.length === 0 ? (
            <p className="text-sm text-slate-500">
              No doctors currently have access to your records. Visit the Doctors page to share your
              health history with a physician.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {grants.map((g) => (
                <li key={g.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#0B172A]">
                      {g.doctorName} · <span className="font-normal text-slate-600">{g.doctorSpecialization}</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Status: <span className="font-medium capitalize text-slate-700">{g.status}</span> · {g.reason || 'Consultation access'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {g.status === 'pending' && g.requestedBy === 'doctor' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void onRespondGrant(g, 'approved')}
                          className="px-3 py-1.5 rounded-lg bg-[#0D9488] text-white text-xs font-medium hover:bg-teal-700"
                        >
                          Approve Access
                        </button>
                        <button
                          type="button"
                          onClick={() => void onRespondGrant(g, 'declined')}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {(g.status === 'approved' || (g.status === 'pending' && g.requestedBy === 'patient')) && (
                      <button
                        type="button"
                        onClick={() => void onRevokeGrant(g)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-medium hover:bg-rose-50 transition-colors"
                      >
                        <ShieldOff className="w-3.5 h-3.5" />
                        Revoke Access
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    );
  }

  // Doctor view
  const approvedGrants = grants.filter((g) => g.status === 'approved');
  const pendingGrants = grants.filter((g) => g.status === 'pending');
  const filteredApproved = approvedGrants.filter((g) =>
    g.patientName.toLowerCase().includes(query.trim().toLowerCase())
  );

  const activePatientId = selectedPatientId && authorizedProfiles[selectedPatientId]
    ? selectedPatientId
    : filteredApproved[0]?.patientId ?? null;
  const activeProfile = activePatientId ? authorizedProfiles[activePatientId] : null;
  const activeReadings = activePatientId ? authorizedReadings[activePatientId] || [] : [];
  const activeAlerts = activePatientId ? authorizedAlerts[activePatientId] || [] : [];
  const activeReports = activePatientId ? authorizedReports[activePatientId] || [] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B172A]">Patients</h2>
          <p className="text-sm text-slate-600 mt-1">
            Only patients with approved consent are visible. Private family lists and AI chat
            histories remain restricted to the patient.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search authorized patients"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-[#0891B2]"
          />
        </div>
      </div>

      {/* Pending Requests Queue */}
      {pendingGrants.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5">
          <h3 className="font-display text-base font-bold text-[#0B172A] mb-3">
            Pending Patient Requests
          </h3>
          <div className="divide-y divide-slate-100">
            {pendingGrants.map((g) => (
              <div key={g.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#0B172A]">{g.patientName}</p>
                  <p className="text-xs text-slate-500">{g.reason || 'Requested review'}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void onRespondGrant(g, 'approved')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D9488] text-white text-xs font-medium hover:bg-teal-700"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Accept Request
                  </button>
                  <button
                    type="button"
                    onClick={() => void onRespondGrant(g, 'declined')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <X className="w-3.5 h-3.5" />
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Split Roster & Authorized Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4">
          <h3 className="text-xs font-semibold text-slate-500 px-2 mb-2">
            Authorized Roster ({filteredApproved.length})
          </h3>
          {filteredApproved.length === 0 ? (
            <div className="p-4 text-center">
              <Lock className="w-6 h-6 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-500">
                No authorized patients match your filter yet.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {filteredApproved.map((g) => {
                const isSelected = activePatientId === g.patientId;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onSelectPatient(g.patientId)}
                    className={`w-full text-left flex items-center gap-3 px-3 py-3 rounded-xl transition-colors ${
                      isSelected
                        ? 'bg-cyan-50 text-[#0B172A] border border-cyan-200'
                        : 'hover:bg-slate-50 border border-transparent'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#0B172A] text-cyan-300 flex items-center justify-center shrink-0">
                      <UserRound className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{g.patientName}</p>
                      <p className="text-xs text-slate-500 truncate">Approved access</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6">
          {!activeProfile ? (
            <div className="py-12 text-center">
              <ShieldCheck className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-700">Select an authorized patient</p>
              <p className="text-xs text-slate-500 mt-1">
                Patient health histories, readings, alerts, and reports appear strictly after
                explicit consent.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="border-b border-slate-200 pb-4">
                <p className="text-xs font-medium text-[#0D9488] mb-1">Authorized Patient Record</p>
                <h3 className="font-display text-2xl font-bold text-[#0B172A]">
                  {activeProfile.fullName}
                </h3>
                <p className="text-sm text-slate-600 mt-1 tabular-nums">
                  {activeProfile.age} yrs · {activeProfile.gender} · Blood Group{' '}
                  {activeProfile.bloodGroup}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Existing Conditions</p>
                  <p className="text-[#0B172A] mt-0.5">{activeProfile.existingConditions || 'None reported'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Current Health Problem</p>
                  <p className="text-[#0B172A] mt-0.5">{activeProfile.currentProblem || 'None reported'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Reported Symptoms</p>
                  <p className="text-[#0B172A] mt-0.5">{activeProfile.symptoms || 'None reported'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Emergency Contact</p>
                  <p className="text-[#0B172A] mt-0.5">
                    {activeProfile.emergencyContactName} ({activeProfile.emergencyContactPhone})
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-5">
                <h4 className="font-display text-base font-semibold text-[#0B172A] mb-3">
                  Recent Health Readings ({activeReadings.length})
                </h4>
                {activeReadings.length === 0 ? (
                  <p className="text-sm text-slate-500">No readings recorded by this patient yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3">Date</th>
                          <th className="py-2 pr-3">BP</th>
                          <th className="py-2 pr-3">HR</th>
                          <th className="py-2 pr-3">Temp</th>
                          <th className="py-2 pr-3">SpO2</th>
                          <th className="py-2 pr-3">Sugar</th>
                          <th className="py-2">Entry</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        {activeReadings.slice(0, 6).map((r) => (
                          <tr key={r.id}>
                            <td className="py-2 pr-3 font-sans text-slate-600">
                              {formatDateTime(r.recordedAt)}
                            </td>
                            <td className="py-2 pr-3 text-[#0B172A]">
                              {r.systolic}/{r.diastolic}
                            </td>
                            <td className="py-2 pr-3">{r.heartRate}</td>
                            <td className="py-2 pr-3">{r.temperatureF.toFixed(1)}°F</td>
                            <td className="py-2 pr-3">{r.spo2}%</td>
                            <td className="py-2 pr-3">{r.bloodSugar}</td>
                            <td className="py-2 font-sans text-slate-500">Manual</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-slate-100 pt-5">
                <div>
                  <h4 className="font-display text-sm font-semibold text-[#0B172A] mb-2">
                    Alerts ({activeAlerts.length})
                  </h4>
                  {activeAlerts.length === 0 ? (
                    <p className="text-xs text-slate-500">No active alerts.</p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {activeAlerts.slice(0, 4).map((a) => (
                        <li key={a.id} className="text-slate-700">
                          <span className="font-semibold text-[#0B172A]">{a.title}</span> — {a.status}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h4 className="font-display text-sm font-semibold text-[#0B172A] mb-2">
                    Reports ({activeReports.length})
                  </h4>
                  {activeReports.length === 0 ? (
                    <p className="text-xs text-slate-500">No reports logged.</p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {activeReports.slice(0, 4).map((r) => (
                        <li key={r.id} className="text-slate-700">
                          <span className="font-semibold text-[#0B172A]">{r.title}</span> · {r.recordedDate}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
