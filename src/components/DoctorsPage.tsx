import { type FormEvent, useState } from 'react';
import {
  Building2,
  Calendar,
  Clock,
  GraduationCap,
  Search,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import type {
  AccessGrant,
  AppointmentMode,
  DoctorPublic,
  UserRole,
} from '../lib/types';

interface DoctorsPageProps {
  role: UserRole;
  currentUserId: string;
  doctors: DoctorPublic[];
  grants: AccessGrant[];
  onShareRecords: (doctor: DoctorPublic, reason: string, status: 'pending' | 'approved') => Promise<void>;
  onRevokeGrant: (grant: AccessGrant) => Promise<void>;
  onBookAppointment: (params: {
    doctor: DoctorPublic;
    date: string;
    time: string;
    mode: AppointmentMode;
    reason: string;
    notes: string;
  }) => Promise<void>;
}

export function DoctorsPage({
  role,
  currentUserId,
  doctors,
  grants,
  onShareRecords,
  onRevokeGrant,
  onBookAppointment,
}: DoctorsPageProps) {
  const [search, setSearch] = useState('');
  const [bookingDoctor, setBookingDoctor] = useState<DoctorPublic | null>(null);
  const [shareDoctor, setShareDoctor] = useState<DoctorPublic | null>(null);

  const [shareReason, setShareReason] = useState('Follow-up review of vital signs and symptoms');
  const [shareImmediate, setShareImmediate] = useState(true);

  const [aptDate, setAptDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [aptTime, setAptTime] = useState('10:30 AM');
  const [aptMode, setAptMode] = useState<AppointmentMode>('video');
  const [aptReason, setAptReason] = useState('');
  const [aptNotes, setAptNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filtered = doctors.filter((d) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      d.fullName.toLowerCase().includes(q) ||
      d.specialization.toLowerCase().includes(q) ||
      d.hospital.toLowerCase().includes(q) ||
      d.qualification.toLowerCase().includes(q)
    );
  });

  const getGrantForDoctor = (doctorId: string) =>
    grants.find((g) => g.doctorId === doctorId);

  const handleConfirmShare = async (e: FormEvent) => {
    e.preventDefault();
    if (!shareDoctor) return;
    setSubmitting(true);
    try {
      await onShareRecords(
        shareDoctor,
        shareReason.trim() || 'Consultation & record access',
        shareImmediate ? 'approved' : 'pending'
      );
      setShareDoctor(null);
      setShareReason('Follow-up review of vital signs and symptoms');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmBooking = async (e: FormEvent) => {
    e.preventDefault();
    if (!bookingDoctor) return;
    if (!aptDate || !aptTime.trim() || !aptReason.trim()) {
      setFormError('Please provide date, time, and reason for the appointment.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await onBookAppointment({
        doctor: bookingDoctor,
        date: aptDate,
        time: aptTime,
        mode: aptMode,
        reason: aptReason,
        notes: aptNotes,
      });
      setBookingDoctor(null);
      setAptReason('');
      setAptNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B172A]">Doctors Directory</h2>
          <p className="text-sm text-slate-600 mt-1">
            {role === 'patient'
              ? 'Discover registered Care Connect AI doctors, book consultations, and control record sharing.'
              : 'Registered specialists currently listed as accepting patients. Personal contact details remain private.'}
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, specialty, hospital"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-[#0891B2]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <Stethoscope className="w-9 h-9 text-slate-300 mx-auto mb-3" />
          <h3 className="font-display text-lg font-semibold text-[#0B172A]">
            No doctors found yet
          </h3>
          <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
            {search
              ? 'Try clearing your search filter.'
              : 'Doctors appear here automatically after completing Doctor Registration with directory listing enabled.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((doc) => {
            const grant = getGrantForDoctor(doc.uid);
            const isSelf = doc.uid === currentUserId;
            return (
              <div
                key={doc.uid}
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#0891B2]">{doc.specialization}</p>
                      <h3 className="font-display text-lg font-bold text-[#0B172A] mt-0.5">
                        {doc.fullName} {isSelf && <span className="text-xs font-normal text-slate-500">(You)</span>}
                      </h3>
                    </div>
                    <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
                      {doc.yearsExperience} yrs
                    </span>
                  </div>

                  <div className="mt-4 space-y-2 text-xs text-slate-600">
                    <p className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>
                        {doc.qualification} · {doc.university}
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{doc.hospital}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{doc.availability}</span>
                    </p>
                  </div>
                </div>

                {role === 'patient' && (
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setBookingDoctor(doc);
                        setFormError(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B172A] text-white text-xs font-semibold hover:bg-[#11223D] transition-colors whitespace-nowrap"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      Book Appointment
                    </button>

                    {grant?.status === 'approved' ? (
                      <button
                        type="button"
                        onClick={() => void onRevokeGrant(grant)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-teal-300 bg-teal-50 text-teal-800 text-xs font-medium hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 transition-colors whitespace-nowrap"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Records Shared (Revoke)
                      </button>
                    ) : grant?.status === 'pending' ? (
                      <button
                        type="button"
                        onClick={() => void onRevokeGrant(grant)}
                        className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-600 text-xs font-medium hover:bg-slate-50 whitespace-nowrap"
                      >
                        Request Pending (Cancel)
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShareDoctor(doc)}
                        className="px-3.5 py-2 rounded-lg border border-cyan-300 text-[#0891B2] text-xs font-semibold hover:bg-cyan-50 transition-colors whitespace-nowrap"
                      >
                        Share Records
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Share Records Modal */}
      {shareDoctor && (
        <div className="fixed inset-0 z-50 bg-[#07101F]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-[#0B172A]">
                Share Records with {shareDoctor.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setShareDoctor(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmShare} className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                This allows the doctor to read your patient profile, health readings, alerts, and
                medical reports. Family contacts and private AI chats remain hidden.
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Reason for consultation
                </label>
                <textarea
                  rows={2}
                  value={shareReason}
                  onChange={(e) => setShareReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                />
              </div>
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareImmediate}
                  onChange={(e) => setShareImmediate(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0891B2]"
                />
                <span>Grant immediate access (uncheck to send a pending request first).</span>
              </label>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShareDoctor(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : shareImmediate ? 'Grant Access' : 'Send Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Book Appointment Modal */}
      {bookingDoctor && (
        <div className="fixed inset-0 z-50 bg-[#07101F]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-[#0B172A]">
                Book with {bookingDoctor.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setBookingDoctor(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmBooking} className="space-y-4">
              {formError && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date *</label>
                  <input
                    type="date"
                    value={aptDate}
                    onChange={(e) => setAptDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Time *</label>
                  <input
                    type="text"
                    value={aptTime}
                    onChange={(e) => setAptTime(e.target.value)}
                    placeholder="10:30 AM"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Consultation Mode
                </label>
                <select
                  value={aptMode}
                  onChange={(e) => setAptMode(e.target.value as AppointmentMode)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="video">Video Consultation</option>
                  <option value="in_person">In-Person Visit</option>
                  <option value="phone">Phone Consultation</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Reason *</label>
                <input
                  type="text"
                  value={aptReason}
                  onChange={(e) => setAptReason(e.target.value)}
                  placeholder="e.g., Persistent headache and BP check"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Notes (optional)
                </label>
                <textarea
                  rows={2}
                  value={aptNotes}
                  onChange={(e) => setAptNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingDoctor(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#0B172A] text-white text-sm font-semibold hover:bg-[#11223D] disabled:opacity-60"
                >
                  {submitting ? 'Booking...' : 'Confirm Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
