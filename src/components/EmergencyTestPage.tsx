import { type FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Info,
  Loader2,
  MapPin,
  Navigation,
  PhoneCall,
  ShieldAlert,
  Siren,
  UserRound,
  X,
} from 'lucide-react';
import type {
  EmergencyAlertRequest,
  EmergencyAlertStatus,
  EmergencyLocationSource,
  EmergencyNotificationConfig,
  FamilyMember,
  NavSection,
  PatientProfile,
  UserRole,
} from '../lib/types';
import { formatDateTime } from '../lib/vitals';

interface EmergencyTestPageProps {
  role: UserRole;
  profile: PatientProfile | null;
  familyMembers: FamilyMember[];
  emergencyAlerts: EmergencyAlertRequest[];
  notificationConfig: EmergencyNotificationConfig | null;
  onTriggerSos: (params: {
    emergencyType: string;
    notes: string;
    locationSource: EmergencyLocationSource;
    latitude: number | null;
    longitude: number | null;
    locationAccuracyM: number | null;
    manualLocation: string;
  }) => Promise<{ ok: boolean; error?: string; alert?: EmergencyAlertRequest }>;
  onUpdateEmergencyStatus: (
    alert: EmergencyAlertRequest,
    status: EmergencyAlertStatus,
    responderNote: string
  ) => Promise<void>;
  onLogDrill: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

const EMERGENCY_TYPES = [
  'Chest Pain / Cardiac',
  'Breathing Difficulty',
  'Severe Pain / High Fever',
  'Accident / Injury',
  'Fall / Fainting',
  'Stroke Warning Signs',
  'Other Emergency',
];

const STATUS_META: Record<
  EmergencyAlertStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'Pending',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  acknowledged: {
    label: 'Acknowledged',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  in_progress: {
    label: 'Response in Progress',
    badgeClass: 'bg-cyan-50 text-[#0E7490] border-cyan-200',
  },
  resolved: {
    label: 'Resolved',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
  },
};

const EMERGENCY_PROTOCOLS = [
  {
    title: 'Chest Pain or Severe Shortness of Breath',
    steps: [
      'Call your local emergency medical number (112, 911, or 108) immediately.',
      'Have the person sit upright calmly and loosen any tight clothing.',
      'Do not drive yourself to the hospital if experiencing chest pressure or dizziness.',
      'Keep emergency contact info, current medications, and allergies ready for responders.',
    ],
  },
  {
    title: 'Stroke Warning Signs (FAST)',
    steps: [
      'Face: Ask the person to smile — check if one side droops.',
      'Arms: Ask them to raise both arms — check if one drifts downward.',
      'Speech: Ask them to repeat a simple sentence — listen for slurred words.',
      'Time: Note when symptoms started and seek emergency care immediately.',
    ],
  },
  {
    title: 'Very High Fever or Severe Dehydration',
    steps: [
      'Re-measure body temperature accurately and record it in Health Readings.',
      'Offer small sips of water or oral rehydration fluids if alert and able to swallow.',
      'Watch for confusion, stiff neck, persistent vomiting, or difficulty breathing.',
      'Seek urgent medical evaluation for temperatures >= 103 °F (39.4 °C) or lasting > 3 days.',
    ],
  },
  {
    title: 'Fainting or Unresponsiveness',
    steps: [
      'Check if the person is breathing normally and respond to gentle voice/shoulder tap.',
      'Call emergency services right away if they do not wake quickly or breathing is abnormal.',
      'Keep the area clear and stay on the line with the emergency dispatcher.',
      'Do not give food or water until the person is completely alert.',
    ],
  },
];

function NotificationDeliveryNotice({
  status,
  details,
}: {
  status: EmergencyAlertRequest['notificationChannelStatus'];
  details: string;
}) {
  if (status === 'sent') {
    return (
      <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900 flex items-start gap-2">
        <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">{details}</p>
      </div>
    );
  }
  if (status === 'failed') {
    return (
      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Notification delivery issue:</strong> {details}
        </p>
      </div>
    );
  }
  if (status === 'pending_dispatch') {
    return (
      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-center gap-2">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0891B2] shrink-0" />
        <p>Sending notification to backend...</p>
      </div>
    );
  }
  return (
    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
      <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
      <p className="leading-relaxed">{details}</p>
    </div>
  );
}

export function EmergencyTestPage({
  role,
  profile,
  familyMembers,
  emergencyAlerts,
  notificationConfig,
  onTriggerSos,
  onUpdateEmergencyStatus,
  onLogDrill,
  onNavigate,
}: EmergencyTestPageProps) {
  // Patient SOS state
  const [emergencyType, setEmergencyType] = useState(EMERGENCY_TYPES[0]);
  const [sosNotes, setSosNotes] = useState('');
  const [locationMode, setLocationMode] = useState<'gps' | 'manual'>('gps');
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'captured' | 'denied'>('idle');
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const [manualLocation, setManualLocation] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [submittingSos, setSubmittingSos] = useState(false);
  const [sosError, setSosError] = useState<string | null>(null);

  // Doctor responder state
  const [historyFilter, setHistoryFilter] = useState<'all' | EmergencyAlertStatus>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Preserved readiness drill state
  const [drillCompleted, setDrillCompleted] = useState(false);
  const [runningDrill, setRunningDrill] = useState(false);

  const primaryFamily = familyMembers.find((f) => f.isPrimaryEmergency) || familyMembers[0] || null;
  const hasContact = Boolean(profile?.emergencyContactPhone || primaryFamily?.phone);

  const activePatientAlert = useMemo(
    () =>
      role === 'patient'
        ? emergencyAlerts.find((a) => a.status !== 'resolved') || null
        : null,
    [role, emergencyAlerts]
  );

  const filteredDoctorAlerts = useMemo(
    () =>
      historyFilter === 'all'
        ? emergencyAlerts
        : emergencyAlerts.filter((a) => a.status === historyFilter),
    [emergencyAlerts, historyFilter]
  );

  const handleCaptureLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus('denied');
      setLocationMode('manual');
      setGpsError('Browser geolocation is unavailable. Please enter your location manually.');
      return;
    }

    setGpsStatus('loading');
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude);
        setLongitude(pos.coords.longitude);
        setAccuracyM(Math.round(pos.coords.accuracy));
        setGpsStatus('captured');
        setLocationMode('gps');
        setGpsError(null);
      },
      (err) => {
        setGpsStatus('denied');
        setLocationMode('manual');
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            'Location permission was denied. Please enter your current address or landmark manually below.'
          );
        } else {
          setGpsError(
            'Could not determine GPS location right now. Please enter your location manually below.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  };

  const handleOpenConfirm = (e: FormEvent) => {
    e.preventDefault();
    setSosError(null);

    if (activePatientAlert) {
      setSosError(
        `You already have an active emergency alert (${activePatientAlert.id}). Wait for hospital staff to resolve it before submitting another.`
      );
      return;
    }

    if (!profile) {
      setSosError('Complete your Patient Profile in Settings before triggering an emergency SOS alert.');
      return;
    }

    if (locationMode === 'gps' && (latitude === null || longitude === null)) {
      setSosError(
        'Capture your current GPS location first, or switch to manual location entry.'
      );
      return;
    }

    if (locationMode === 'manual' && manualLocation.trim().length < 3) {
      setSosError('Enter a clear manual location (street, landmark, room, or city).');
      return;
    }

    setShowConfirmModal(true);
  };

  const handleConfirmSendSos = async () => {
    if (submittingSos) return;
    setSubmittingSos(true);
    setSosError(null);
    try {
      const result = await onTriggerSos({
        emergencyType,
        notes: sosNotes.trim(),
        locationSource: locationMode,
        latitude: locationMode === 'gps' ? latitude : null,
        longitude: locationMode === 'gps' ? longitude : null,
        locationAccuracyM: locationMode === 'gps' ? accuracyM : null,
        manualLocation: locationMode === 'manual' ? manualLocation.trim() : '',
      });
      if (!result.ok) {
        setSosError(result.error || 'Could not submit your emergency alert.');
      } else {
        setSosNotes('');
        setShowConfirmModal(false);
      }
    } finally {
      setSubmittingSos(false);
    }
  };

  const handleDoctorStatusChange = async (
    alert: EmergencyAlertRequest,
    status: EmergencyAlertStatus
  ) => {
    setUpdatingId(alert.id);
    try {
      const note = noteDrafts[alert.id] ?? alert.responderNote ?? '';
      await onUpdateEmergencyStatus(alert, status, note);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRunReadinessCheck = async () => {
    setRunningDrill(true);
    try {
      if (role === 'patient') {
        await onLogDrill();
      }
      setDrillCompleted(true);
    } finally {
      setRunningDrill(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0B172A]">
          {role === 'doctor' ? 'Emergency Alert Command & History' : 'Emergency Alert & SOS'}
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          {role === 'doctor'
            ? 'Monitor incoming patient emergency SOS alerts in real time, review location and medical details, and update response status.'
            : 'Send an urgent SOS alert with your registered profile and location to authorized medical staff, review emergency contacts, or run a safe readiness check.'}
        </p>
      </div>

      {/* Important Direct-Dispatch Notice */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
          Submitting an SOS alert stores a live emergency request and immediately notifies authorized
          medical staff inside Care Connect AI. It does <strong>not</strong> automatically dial
          police or ambulance services — in a life-threatening emergency, always call{' '}
          <strong>112 / 911 / 108</strong> directly as well.
        </p>
      </div>

      {/* Real Notification Channel Status Bar */}
      {notificationConfig && (
        <div className="bg-white border border-slate-200 rounded-2xl px-5 py-3.5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
          <span className="font-semibold text-[#0B172A]">Notification channels:</span>
          <span className="inline-flex items-center gap-1.5 text-teal-700 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            In-app real-time dashboard alerts: Active
          </span>
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              notificationConfig.emailConfigured ? 'text-teal-700' : 'text-slate-500'
            }`}
          >
            {notificationConfig.emailConfigured ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            )}
            Email alerts:{' '}
            {notificationConfig.emailConfigured
              ? `Configured (${notificationConfig.adminEmailHint})`
              : 'Not configured'}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              notificationConfig.webhookConfigured ? 'text-teal-700' : 'text-slate-500'
            }`}
          >
            {notificationConfig.webhookConfigured ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            )}
            Webhook dispatch: {notificationConfig.webhookConfigured ? 'Configured' : 'Not configured'}
          </span>
        </div>
      )}

      {/* ---------------- PATIENT: LIVE EMERGENCY SOS PANEL ---------------- */}
      {role === 'patient' && (
        <section className="bg-white border border-rose-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Siren className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#0B172A]">
                  Trigger Emergency SOS Alert
                </h3>
                <p className="text-xs text-slate-500">
                  Automatically attaches your registered profile, phone number, blood group, and
                  medical conditions.
                </p>
              </div>
            </div>
            {activePatientAlert && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-semibold ${
                  STATUS_META[activePatientAlert.status].badgeClass
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                Active: {STATUS_META[activePatientAlert.status].label}
              </span>
            )}
          </div>

          {activePatientAlert ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-rose-900">
                    Active Alert: {activePatientAlert.emergencyType}
                  </p>
                  <span className="font-mono text-xs text-rose-700">{activePatientAlert.id}</span>
                </div>
                <p className="text-xs text-slate-700">
                  Submitted {formatDateTime(activePatientAlert.triggeredAtIso)} · Location:{' '}
                  {activePatientAlert.locationSource === 'gps' &&
                  activePatientAlert.latitude !== null &&
                  activePatientAlert.longitude !== null
                    ? `${activePatientAlert.latitude.toFixed(5)}, ${activePatientAlert.longitude.toFixed(5)}`
                    : activePatientAlert.manualLocation}
                </p>
                {activePatientAlert.respondedByName && (
                  <p className="text-xs text-slate-800">
                    Assigned responder: <strong>{activePatientAlert.respondedByName}</strong>
                    {activePatientAlert.responderNote
                      ? ` — ${activePatientAlert.responderNote}`
                      : ''}
                  </p>
                )}
                <p className="text-[11px] text-rose-800">
                  Duplicate alerts are locked while this request is open. You can submit a new SOS
                  alert once medical staff marks it as Resolved.
                </p>
              </div>

              <NotificationDeliveryNotice
                status={activePatientAlert.notificationChannelStatus}
                details={activePatientAlert.notificationDetails}
              />
            </div>
          ) : (
            <form onSubmit={handleOpenConfirm} className="space-y-5">
              {/* Auto-retrieved patient info summary */}
              {profile && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-xl bg-[#F4F7FA] border border-slate-200 text-xs">
                  <div>
                    <p className="text-slate-500">Patient Name</p>
                    <p className="font-semibold text-[#0B172A] mt-0.5">{profile.fullName}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Patient ID</p>
                    <p className="font-mono text-[#0B172A] mt-0.5 truncate">{profile.uid}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Registered Phone</p>
                    <p className="font-mono text-[#0B172A] mt-0.5">
                      {profile.phone || 'Not provided'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Blood Group &amp; Conditions</p>
                    <p className="font-medium text-[#0B172A] mt-0.5 truncate">
                      {profile.bloodGroup}
                      {profile.existingConditions ? ` · ${profile.existingConditions}` : ''}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Emergency Type *
                  </label>
                  <select
                    value={emergencyType}
                    onChange={(e) => setEmergencyType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-[#0B172A] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                  >
                    {EMERGENCY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Location Method *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLocationMode('gps');
                        setSosError(null);
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                        locationMode === 'gps'
                          ? 'bg-[#0B172A] text-white border-[#0B172A]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      GPS Location
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLocationMode('manual');
                        setSosError(null);
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                        locationMode === 'manual'
                          ? 'bg-[#0B172A] text-white border-[#0B172A]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Enter Manually
                    </button>
                  </div>
                </div>
              </div>

              {locationMode === 'gps' ? (
                <div className="p-4 rounded-xl border border-slate-200 bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs space-y-1">
                    {gpsStatus === 'captured' && latitude !== null && longitude !== null ? (
                      <>
                        <p className="font-semibold text-teal-800 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-teal-600" />
                          Location captured
                        </p>
                        <p className="font-mono text-slate-700 tabular-nums">
                          {latitude.toFixed(6)}, {longitude.toFixed(6)}
                          {accuracyM !== null ? ` (±${accuracyM} m)` : ''}
                        </p>
                      </>
                    ) : gpsStatus === 'loading' ? (
                      <p className="text-slate-600 flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-[#0891B2]" />
                        Requesting browser location permission...
                      </p>
                    ) : (
                      <p className="text-slate-600">
                        Share your current latitude and longitude so responders can find you faster.
                      </p>
                    )}
                    {gpsError && <p className="text-rose-700 font-medium">{gpsError}</p>}
                  </div>
                  <button
                    type="button"
                    disabled={gpsStatus === 'loading'}
                    onClick={handleCaptureLocation}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0891B2] text-white text-xs font-semibold hover:bg-[#0E7490] disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    {gpsStatus === 'captured' ? 'Refresh Location' : 'Get Current Location'}
                  </button>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Current Address / Landmark *
                  </label>
                  <input
                    type="text"
                    value={manualLocation}
                    onChange={(e) => {
                      setManualLocation(e.target.value);
                      setSosError(null);
                    }}
                    placeholder="e.g., Flat 302, Green Park Apartments, near City Metro Station"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B172A] focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-[#0891B2]"
                  />
                  {gpsError && <p className="text-xs text-amber-800 mt-1.5">{gpsError}</p>}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Brief Emergency Details / Symptoms (optional)
                </label>
                <textarea
                  rows={2}
                  value={sosNotes}
                  onChange={(e) => setSosNotes(e.target.value)}
                  placeholder="Describe what happened, pain severity, or whether you are alone..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B172A] focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-[#0891B2]"
                />
              </div>

              {sosError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {sosError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500">
                  You will be asked to confirm all details before the alert is submitted.
                </p>
                <button
                  type="submit"
                  disabled={submittingSos}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  <ShieldAlert className="w-4 h-4" />
                  Trigger Emergency Alert
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* ---------------- DOCTOR / STAFF: LIVE EMERGENCY QUEUE & HISTORY ---------------- */}
      {role === 'doctor' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0B172A]">
                Incoming Emergency Alerts &amp; History ({emergencyAlerts.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Live updates stream automatically. All status updates are recorded permanently.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'pending', label: 'Pending' },
                  { id: 'acknowledged', label: 'Acknowledged' },
                  { id: 'in_progress', label: 'In Progress' },
                  { id: 'resolved', label: 'Resolved' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHistoryFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    historyFilter === tab.id
                      ? 'bg-white text-[#0B172A] shadow-sm'
                      : 'text-slate-600 hover:text-[#0B172A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredDoctorAlerts.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl">
              <ShieldAlert className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#0B172A]">No emergency alerts in this view</p>
              <p className="text-xs text-slate-500 mt-1">
                Patient SOS submissions will appear here immediately with location and medical
                details.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredDoctorAlerts.map((alert) => {
                const isResolved = alert.status === 'resolved';
                const draftNote = noteDrafts[alert.id] ?? alert.responderNote ?? '';
                const mapsUrl =
                  alert.locationSource === 'gps' &&
                  alert.latitude !== null &&
                  alert.longitude !== null
                    ? `https://www.google.com/maps?q=${encodeURIComponent(
                        `${alert.latitude},${alert.longitude}`
                      )}`
                    : null;

                return (
                  <article
                    key={alert.id}
                    className={`border rounded-2xl p-5 space-y-4 ${
                      alert.status === 'pending'
                        ? 'border-rose-300 bg-rose-50/30'
                        : alert.status === 'resolved'
                          ? 'border-slate-200 bg-slate-50/40'
                          : 'border-amber-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${
                              STATUS_META[alert.status].badgeClass
                            }`}
                          >
                            {STATUS_META[alert.status].label}
                          </span>
                          <span className="font-mono text-xs text-slate-500">{alert.id}</span>
                          <span className="text-xs text-slate-500">
                            · {formatDateTime(alert.triggeredAtIso)}
                          </span>
                        </div>
                        <h4 className="font-display text-base font-bold text-[#0B172A]">
                          {alert.emergencyType} — {alert.patientName}
                        </h4>
                        <p className="text-xs text-slate-600 mt-1">
                          Patient ID: <span className="font-mono">{alert.patientId}</span> · Phone:{' '}
                          <span className="font-mono">{alert.patientPhone || 'N/A'}</span> · Blood:{' '}
                          <strong>{alert.bloodGroup}</strong>
                        </p>
                      </div>

                      {mapsUrl && (
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-300 bg-white text-[#0891B2] text-xs font-semibold hover:bg-cyan-50 whitespace-nowrap shrink-0"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          Open Map
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs bg-white border border-slate-200 rounded-xl p-3.5">
                      <div>
                        <p className="text-slate-500">Location</p>
                        <p className="text-[#0B172A] font-medium mt-0.5">
                          {alert.locationSource === 'gps' &&
                          alert.latitude !== null &&
                          alert.longitude !== null
                            ? `GPS ${alert.latitude.toFixed(5)}, ${alert.longitude.toFixed(5)}${
                                alert.locationAccuracyM !== null
                                  ? ` (±${alert.locationAccuracyM}m)`
                                  : ''
                              }`
                            : alert.manualLocation}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Existing Conditions / Notes</p>
                        <p className="text-[#0B172A] mt-0.5">
                          {alert.existingConditions || 'None listed'}
                          {alert.notes ? ` · "${alert.notes}"` : ''}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Emergency Contact</p>
                        <p className="text-[#0B172A] mt-0.5">
                          {alert.emergencyContactName || 'N/A'}
                          {alert.emergencyContactPhone ? ` (${alert.emergencyContactPhone})` : ''}
                        </p>
                      </div>
                    </div>

                    <NotificationDeliveryNotice
                      status={alert.notificationChannelStatus}
                      details={alert.notificationDetails}
                    />

                    {!isResolved ? (
                      <div className="flex flex-col md:flex-row md:items-end gap-3 pt-1">
                        <div className="flex-1">
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Responder note (optional)
                          </label>
                          <input
                            type="text"
                            value={draftNote}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({ ...prev, [alert.id]: e.target.value }))
                            }
                            placeholder="e.g., Ambulance dispatched, contacting patient by phone..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={updatingId === alert.id}
                            onClick={() => void handleDoctorStatusChange(alert, 'acknowledged')}
                            className="px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100 disabled:opacity-60 whitespace-nowrap"
                          >
                            Acknowledge
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === alert.id}
                            onClick={() => void handleDoctorStatusChange(alert, 'in_progress')}
                            className="px-3 py-2 rounded-lg border border-cyan-300 bg-cyan-50 text-[#0E7490] text-xs font-semibold hover:bg-cyan-100 disabled:opacity-60 whitespace-nowrap"
                          >
                            Response in Progress
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === alert.id}
                            onClick={() => void handleDoctorStatusChange(alert, 'resolved')}
                            className="px-3 py-2 rounded-lg bg-[#0D9488] text-white text-xs font-semibold hover:bg-teal-700 disabled:opacity-60 whitespace-nowrap"
                          >
                            Mark Resolved
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-600">
                        Resolved by <strong>{alert.respondedByName || 'Medical Staff'}</strong>
                        {alert.resolvedAtIso ? ` on ${formatDateTime(alert.resolvedAtIso)}` : ''}
                        {alert.responderNote ? ` — "${alert.responderNote}"` : ''}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ---------------- PATIENT: EMERGENCY ALERT HISTORY ---------------- */}
      {role === 'patient' && emergencyAlerts.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-[#0B172A]">
            My Emergency Alert History ({emergencyAlerts.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-medium">
                  <th className="py-2 pr-3">Alert ID</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Location</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Responder Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {emergencyAlerts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-3 font-mono text-slate-600 whitespace-nowrap">
                      {a.id}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[#0B172A] whitespace-nowrap">
                      {a.emergencyType}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDateTime(a.triggeredAtIso)}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 max-w-[200px] truncate">
                      {a.locationSource === 'gps' && a.latitude !== null && a.longitude !== null
                        ? `${a.latitude.toFixed(4)}, ${a.longitude.toFixed(4)}`
                        : a.manualLocation}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                          STATUS_META[a.status].badgeClass
                        }`}
                      >
                        {STATUS_META[a.status].label}
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-600">
                      {a.responderNote || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ---------------- PRESERVED EXISTING CONTACTS, DRILL & PROTOCOLS ---------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2.5 text-rose-600">
            <ShieldAlert className="w-5 h-5" />
            <h3 className="font-display text-lg font-bold text-[#0B172A]">
              Emergency Contacts &amp; Readiness Check
            </h3>
          </div>

          {role === 'patient' ? (
            <div className="space-y-4">
              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs text-slate-500">Registered Emergency Contact</p>
                <p className="text-base font-semibold text-[#0B172A] mt-1">
                  {profile?.emergencyContactName || 'Not added yet'}
                </p>
                <p className="font-mono text-sm text-[#0891B2] tabular-nums mt-0.5">
                  {profile?.emergencyContactPhone || 'Add phone in Settings'}
                </p>
              </div>

              {primaryFamily && (
                <div className="border-t border-slate-100 pt-4">
                  <p className="text-xs text-slate-500">Family Directory Contact</p>
                  <p className="text-sm font-semibold text-[#0B172A] mt-1 flex items-center gap-1.5">
                    <UserRound className="w-4 h-4 text-slate-400" />
                    {primaryFamily.name} ({primaryFamily.relationship})
                  </p>
                  <p className="font-mono text-sm text-slate-700 tabular-nums mt-0.5">
                    {primaryFamily.phone}
                  </p>
                </div>
              )}

              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs text-slate-500">Key Responder Details</p>
                <p className="text-sm text-slate-700 mt-1">
                  Blood Group:{' '}
                  <strong className="text-[#0B172A]">{profile?.bloodGroup || 'Unknown'}</strong>
                </p>
                <p className="text-sm text-slate-700 mt-0.5">
                  Conditions: {profile?.existingConditions || 'None listed'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={runningDrill}
                  onClick={() => void handleRunReadinessCheck()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B172A] text-white text-sm font-semibold hover:bg-[#11223D] disabled:opacity-60 transition-colors"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  {runningDrill ? 'Checking...' : 'Run Readiness Check'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('family')}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:border-[#0B172A]"
                >
                  Manage Family
                </button>
              </div>

              {drillCompleted && (
                <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    {hasContact
                      ? 'Safe readiness check logged in your Alerts history. Your emergency contacts are saved and ready. No external message or SOS alert was sent.'
                      : 'Readiness check logged, but no emergency contact phone is saved yet. Please add one in Settings or Family Members.'}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-600 leading-relaxed">
              Use the Emergency Command section above to handle live patient SOS alerts, and the
              triage reminders alongside for quick reference during urgent response.
            </p>
          )}

          <div className="border-t border-slate-200 pt-4">
            <p className="text-xs font-semibold text-slate-500 mb-2 flex items-center gap-1.5">
              <PhoneCall className="w-3.5 h-3.5" />
              Common Emergency Numbers
            </p>
            <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs tabular-nums">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                <p className="font-bold text-[#0B172A] text-sm">112</p>
                <p className="font-sans text-[11px] text-slate-500">India / EU</p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                <p className="font-bold text-[#0B172A] text-sm">911</p>
                <p className="font-sans text-[11px] text-slate-500">US / Canada</p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                <p className="font-bold text-[#0B172A] text-sm">108</p>
                <p className="font-sans text-[11px] text-slate-500">Ambulance</p>
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 space-y-4">
          {EMERGENCY_PROTOCOLS.map((protocol) => (
            <div
              key={protocol.title}
              className="bg-white border border-slate-200 rounded-2xl p-5"
            >
              <h3 className="font-display text-base font-bold text-[#0B172A] mb-3">
                {protocol.title}
              </h3>
              <ol className="space-y-2 text-sm text-slate-600 list-decimal list-inside leading-relaxed">
                {protocol.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      </div>

      {/* ---------------- CONFIRMATION MODAL (NO window.confirm) ---------------- */}
      {showConfirmModal && profile && (
        <div className="fixed inset-0 z-50 bg-[#07101F]/70 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-rose-600">
                <Siren className="w-5 h-5" />
                <h3 className="font-display text-lg font-bold text-[#0B172A]">
                  Confirm Emergency SOS Alert
                </h3>
              </div>
              <button
                type="button"
                disabled={submittingSos}
                onClick={() => setShowConfirmModal(false)}
                className="text-slate-400 hover:text-slate-700"
                aria-label="Close confirmation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              This will immediately log an urgent emergency request and notify authorized medical
              staff inside Care Connect AI with the following details:
            </p>

            <div className="bg-[#F4F7FA] border border-slate-200 rounded-xl p-3.5 text-xs space-y-1.5">
              <p>
                <strong>Emergency:</strong> {emergencyType}
              </p>
              <p>
                <strong>Patient:</strong> {profile.fullName} ({profile.bloodGroup})
              </p>
              <p>
                <strong>Phone:</strong> {profile.phone || 'Not provided'}
              </p>
              <p>
                <strong>Location:</strong>{' '}
                {locationMode === 'gps' && latitude !== null && longitude !== null
                  ? `GPS ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
                  : manualLocation.trim()}
              </p>
              {sosNotes.trim() && (
                <p>
                  <strong>Notes:</strong> {sosNotes.trim()}
                </p>
              )}
            </div>

            {sosError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {sosError}
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={submittingSos}
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingSos}
                onClick={() => void handleConfirmSendSos()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-60"
              >
                {submittingSos && <Loader2 className="w-4 h-4 animate-spin" />}
                {submittingSos ? 'Sending Alert...' : 'Confirm & Send SOS'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
