import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'patient' | 'doctor';
export type GenderOption = 'Male' | 'Female' | 'Other' | 'Prefer not to say';
export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';
export type GrantStatus = 'pending' | 'approved' | 'declined' | 'revoked';
export type AlertCategory = 'health' | 'emergency' | 'notification' | 'family';
export type AlertSeverity = 'info' | 'warning' | 'critical';
export type AlertStatus = 'active' | 'acknowledged' | 'resolved';
export type AlertSource =
  | 'manual'
  | 'vital_threshold'
  | 'doctor_advisory'
  | 'emergency_drill'
  | 'emergency_sos';
export type EmergencyAlertStatus = 'pending' | 'acknowledged' | 'in_progress' | 'resolved';
export type EmergencyLocationSource = 'gps' | 'manual';
export type EmergencyNotificationStatus =
  | 'pending_dispatch'
  | 'in_app_only'
  | 'sent'
  | 'failed';
export type ReportType =
  | 'lab_summary'
  | 'prescription'
  | 'clinical_note'
  | 'imaging_summary'
  | 'health_history';
export type AppointmentMode = 'in_person' | 'video' | 'phone';
export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export type NavSection =
  | 'dashboard'
  | 'patients'
  | 'doctors'
  | 'family'
  | 'readings'
  | 'alerts'
  | 'emergency'
  | 'reports'
  | 'chat'
  | 'settings';

export interface UserAccount {
  uid: string;
  role: UserRole;
  fullName: string;
  email: string;
  onboardingComplete: boolean;
  notifyThresholdAlerts: boolean;
  notifyAppointments: boolean;
  notifyFamilyLog: boolean;
  shareVitalsWithAI: boolean;
  defaultDoctorVisibility: 'consent_only' | 'directory_hidden';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PatientProfile {
  uid: string;
  fullName: string;
  age: number;
  dateOfBirth: string;
  gender: GenderOption;
  phone: string;
  email: string;
  address: string;
  bloodGroup: BloodGroup;
  existingConditions: string;
  currentProblem: string;
  symptoms: string;
  familyDetails: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface DoctorPublic {
  uid: string;
  fullName: string;
  gender: GenderOption;
  qualification: string;
  university: string;
  specialization: string;
  hospital: string;
  yearsExperience: number;
  availability: string;
  acceptingPatients: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface DoctorPrivate {
  uid: string;
  fullName: string;
  phone: string;
  email: string;
  address: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AccessGrant {
  id: string;
  patientId: string;
  doctorId: string;
  patientName: string;
  doctorName: string;
  doctorSpecialization: string;
  status: GrantStatus;
  reason: string;
  requestedBy: UserRole;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FamilyMember {
  id: string;
  ownerId: string;
  name: string;
  age: number;
  relationship: string;
  phone: string;
  emergencyContact: string;
  isPrimaryEmergency: boolean;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface HealthReading {
  id: string;
  ownerId: string;
  recordedAt: string;
  source: 'manual';
  systolic: number;
  diastolic: number;
  heartRate: number;
  temperatureF: number;
  spo2: number;
  bloodSugar: number;
  notes: string;
  hasWarning: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface HealthAlert {
  id: string;
  ownerId: string;
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  message: string;
  status: AlertStatus;
  source: AlertSource;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MedicalReport {
  id: string;
  ownerId: string;
  title: string;
  reportType: ReportType;
  summary: string;
  recordedDate: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  patientName: string;
  doctorName: string;
  doctorSpecialization: string;
  date: string;
  time: string;
  mode: AppointmentMode;
  reason: string;
  status: AppointmentStatus;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  emergencyFlag: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface EmergencyAlertRequest {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  bloodGroup: BloodGroup;
  existingConditions: string;
  currentProblem: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyType: string;
  notes: string;
  locationSource: EmergencyLocationSource;
  latitude: number | null;
  longitude: number | null;
  locationAccuracyM: number | null;
  manualLocation: string;
  triggeredAtIso: string;
  status: EmergencyAlertStatus;
  notificationChannelStatus: EmergencyNotificationStatus;
  notificationDetails: string;
  respondedBy: string;
  respondedByName: string;
  responderNote: string;
  acknowledgedAtIso: string;
  resolvedAtIso: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface EmergencyNotificationConfig {
  inAppRealtime: boolean;
  emailConfigured: boolean;
  webhookConfigured: boolean;
  adminEmailHint: string;
}

export interface ToastNotice {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}
