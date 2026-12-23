import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  AccessGrant,
  AlertCategory,
  AlertSeverity,
  AlertSource,
  AlertStatus,
  Appointment,
  AppointmentMode,
  AppointmentStatus,
  BloodGroup,
  ChatMessage,
  DoctorPrivate,
  DoctorPublic,
  EmergencyAlertRequest,
  EmergencyAlertStatus,
  EmergencyLocationSource,
  EmergencyNotificationConfig,
  EmergencyNotificationStatus,
  FamilyMember,
  GenderOption,
  GrantStatus,
  HealthAlert,
  HealthReading,
  MedicalReport,
  PatientProfile,
  ReportType,
  UserAccount,
  UserRole,
} from './types';
import { evaluateReading } from './vitals';

const safeId = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

export const clamp = (val: string, max: number) => val.trim().slice(0, max);

// ---------- User Account ----------
export async function getUserAccount(uid: string): Promise<UserAccount | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserAccount) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserAccount(params: {
  uid: string;
  role: UserRole;
  fullName: string;
  email: string;
}): Promise<UserAccount> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);
  let op = OperationType.GET;
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      return existing.data() as UserAccount;
    }
    op = OperationType.CREATE;
    const payload = {
      uid: params.uid,
      role: params.role,
      fullName: clamp(params.fullName, 120) || 'Care Connect User',
      email: clamp(params.email, 160),
      onboardingComplete: false,
      notifyThresholdAlerts: true,
      notifyAppointments: true,
      notifyFamilyLog: true,
      shareVitalsWithAI: true,
      defaultDoctorVisibility: 'consent_only' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      ...payload,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, op, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  prefs: Pick<
    UserAccount,
    | 'notifyThresholdAlerts'
    | 'notifyAppointments'
    | 'notifyFamilyLog'
    | 'shareVitalsWithAI'
    | 'defaultDoctorVisibility'
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      notifyThresholdAlerts: prefs.notifyThresholdAlerts,
      notifyAppointments: prefs.notifyAppointments,
      notifyFamilyLog: prefs.notifyFamilyLog,
      shareVitalsWithAI: prefs.shareVitalsWithAI,
      defaultDoctorVisibility: prefs.defaultDoctorVisibility,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Patient Profile ----------
export async function getPatientProfile(patientId: string): Promise<PatientProfile | null> {
  const path = `patients/${patientId}`;
  try {
    const snap = await getDoc(doc(db, 'patients', patientId));
    return snap.exists() ? (snap.data() as PatientProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface PatientProfileInput {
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
}

export async function savePatientRegistration(
  uid: string,
  input: PatientProfileInput,
  isNew: boolean
): Promise<void> {
  const path = `patients/${uid}`;
  const clean = {
    fullName: clamp(input.fullName, 120),
    age: Math.min(130, Math.max(0, Number(input.age) || 0)),
    dateOfBirth: clamp(input.dateOfBirth, 20),
    gender: input.gender,
    phone: clamp(input.phone, 30),
    email: clamp(input.email, 160),
    address: clamp(input.address, 300),
    bloodGroup: input.bloodGroup,
    existingConditions: clamp(input.existingConditions, 1000),
    currentProblem: clamp(input.currentProblem, 1000),
    symptoms: clamp(input.symptoms, 1000),
    familyDetails: clamp(input.familyDetails, 1000),
    emergencyContactName: clamp(input.emergencyContactName, 120),
    emergencyContactPhone: clamp(input.emergencyContactPhone, 30),
  };
  let activePath = path;
  let op = isNew ? OperationType.CREATE : OperationType.UPDATE;
  try {
    const patientRef = doc(db, 'patients', uid);
    op = OperationType.GET;
    const snap = await getDoc(patientRef);
    if (!snap.exists()) {
      op = OperationType.CREATE;
      await setDoc(patientRef, {
        uid,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      op = OperationType.UPDATE;
      await updateDoc(patientRef, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    }
    activePath = `users/${uid}`;
    op = OperationType.UPDATE;
    await updateDoc(doc(db, 'users', uid), {
      fullName: clean.fullName,
      onboardingComplete: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, op, activePath);
  }
}

// ---------- Doctor Profile ----------
export async function getDoctorPublic(doctorId: string): Promise<DoctorPublic | null> {
  const path = `doctors_public/${doctorId}`;
  try {
    const snap = await getDoc(doc(db, 'doctors_public', doctorId));
    return snap.exists() ? (snap.data() as DoctorPublic) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getDoctorPrivate(doctorId: string): Promise<DoctorPrivate | null> {
  const path = `doctors_private/${doctorId}`;
  try {
    const snap = await getDoc(doc(db, 'doctors_private', doctorId));
    return snap.exists() ? (snap.data() as DoctorPrivate) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface DoctorProfileInput {
  fullName: string;
  phone: string;
  email: string;
  gender: GenderOption;
  qualification: string;
  university: string;
  specialization: string;
  hospital: string;
  yearsExperience: number;
  address: string;
  availability: string;
  acceptingPatients: boolean;
}

export async function saveDoctorRegistration(
  uid: string,
  input: DoctorProfileInput,
  isNew: boolean
): Promise<void> {
  const pubClean = {
    fullName: clamp(input.fullName, 120),
    gender: input.gender,
    qualification: clamp(input.qualification, 160),
    university: clamp(input.university, 200),
    specialization: clamp(input.specialization, 120),
    hospital: clamp(input.hospital, 200),
    yearsExperience: Math.min(80, Math.max(0, Number(input.yearsExperience) || 0)),
    availability: clamp(input.availability, 200),
    acceptingPatients: input.acceptingPatients,
  };
  const privClean = {
    fullName: clamp(input.fullName, 120),
    phone: clamp(input.phone, 30),
    email: clamp(input.email, 160),
    address: clamp(input.address, 300),
  };

  let activePath = `doctors_public/${uid}`;
  let op = isNew ? OperationType.CREATE : OperationType.UPDATE;
  try {
    const pubRef = doc(db, 'doctors_public', uid);
    const privRef = doc(db, 'doctors_private', uid);
    op = OperationType.GET;
    const [pubSnap, privSnap] = await Promise.all([getDoc(pubRef), getDoc(privRef)]);
    if (!pubSnap.exists()) {
      op = OperationType.CREATE;
      await setDoc(pubRef, {
        uid,
        ...pubClean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      op = OperationType.UPDATE;
      await updateDoc(pubRef, {
        ...pubClean,
        updatedAt: serverTimestamp(),
      });
    }
    activePath = `doctors_private/${uid}`;
    if (!privSnap.exists()) {
      op = OperationType.CREATE;
      await setDoc(privRef, {
        uid,
        ...privClean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      op = OperationType.UPDATE;
      await updateDoc(privRef, {
        ...privClean,
        updatedAt: serverTimestamp(),
      });
    }
    activePath = `users/${uid}`;
    op = OperationType.UPDATE;
    await updateDoc(doc(db, 'users', uid), {
      fullName: pubClean.fullName,
      onboardingComplete: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, op, activePath);
  }
}

export async function listPublicDoctors(): Promise<DoctorPublic[]> {
  const path = 'doctors_public';
  try {
    const q = query(
      collection(db, path),
      where('acceptingPatients', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as DoctorPublic);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------- Access Grants (Patient <-> Doctor Consent) ----------
export async function listAccessGrantsForUser(
  uid: string,
  role: UserRole
): Promise<AccessGrant[]> {
  const path = 'access_grants';
  try {
    const field = role === 'patient' ? 'patientId' : 'doctorId';
    const q = query(collection(db, path), where(field, '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AccessGrant, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAccessGrantByPatient(params: {
  patientId: string;
  patientName: string;
  doctor: DoctorPublic;
  status: 'pending' | 'approved';
  reason: string;
}): Promise<AccessGrant> {
  const grantId = `${params.patientId}_${params.doctor.uid}`;
  const path = `access_grants/${grantId}`;
  const ref = doc(db, 'access_grants', grantId);
  const cleanReason = clamp(params.reason, 400);
  let op = OperationType.GET;
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      op = OperationType.UPDATE;
      await updateDoc(ref, {
        status: params.status,
        reason: cleanReason,
        updatedAt: serverTimestamp(),
      });
      const existingData = existing.data() as Omit<AccessGrant, 'id'>;
      return {
        id: grantId,
        ...existingData,
        status: params.status,
        reason: cleanReason,
        updatedAt: null,
      };
    }
    op = OperationType.CREATE;
    const payload = {
      patientId: params.patientId,
      doctorId: params.doctor.uid,
      patientName: clamp(params.patientName, 120),
      doctorName: clamp(params.doctor.fullName, 120),
      doctorSpecialization: clamp(params.doctor.specialization, 120),
      status: params.status,
      reason: cleanReason,
      requestedBy: 'patient' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return { id: grantId, ...payload, createdAt: null, updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, op, path);
  }
}

export async function updateAccessGrantStatus(
  grantId: string,
  status: GrantStatus,
  reason?: string
): Promise<void> {
  const path = `access_grants/${grantId}`;
  try {
    const updates: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (reason !== undefined) {
      updates.reason = clamp(reason, 400);
    }
    await updateDoc(doc(db, 'access_grants', grantId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAccessGrant(grantId: string): Promise<void> {
  const path = `access_grants/${grantId}`;
  try {
    await deleteDoc(doc(db, 'access_grants', grantId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Family Members ----------
export async function listFamilyMembers(patientId: string): Promise<FamilyMember[]> {
  const path = `patients/${patientId}/family_members`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', patientId), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FamilyMember, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addFamilyMember(
  patientId: string,
  input: Omit<FamilyMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<FamilyMember> {
  const id = safeId('fam');
  const path = `patients/${patientId}/family_members/${id}`;
  const payload = {
    ownerId: patientId,
    name: clamp(input.name, 120),
    age: Math.min(130, Math.max(0, Number(input.age) || 0)),
    relationship: clamp(input.relationship, 60),
    phone: clamp(input.phone, 30),
    emergencyContact: clamp(input.emergencyContact, 160),
    isPrimaryEmergency: Boolean(input.isPrimaryEmergency),
    notes: clamp(input.notes, 400),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, `patients/${patientId}/family_members`, id), payload);
    return { id, ...payload, createdAt: null, updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFamilyMember(
  patientId: string,
  id: string,
  input: Omit<FamilyMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `patients/${patientId}/family_members/${id}`;
  try {
    await updateDoc(doc(db, `patients/${patientId}/family_members`, id), {
      name: clamp(input.name, 120),
      age: Math.min(130, Math.max(0, Number(input.age) || 0)),
      relationship: clamp(input.relationship, 60),
      phone: clamp(input.phone, 30),
      emergencyContact: clamp(input.emergencyContact, 160),
      isPrimaryEmergency: Boolean(input.isPrimaryEmergency),
      notes: clamp(input.notes, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFamilyMember(patientId: string, id: string): Promise<void> {
  const path = `patients/${patientId}/family_members/${id}`;
  try {
    await deleteDoc(doc(db, `patients/${patientId}/family_members`, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Health Readings ----------
export async function listHealthReadings(patientId: string): Promise<HealthReading[]> {
  const path = `patients/${patientId}/health_readings`;
  try {
    // Query by ownerId and sort client-side to avoid requiring a composite index
    const q = query(collection(db, path), where('ownerId', '==', patientId), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<HealthReading, 'id'>) }))
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addHealthReading(
  patientId: string,
  input: {
    recordedAt: string;
    systolic: number;
    diastolic: number;
    heartRate: number;
    temperatureF: number;
    spo2: number;
    bloodSugar: number;
    notes: string;
  },
  autoCreateAlert: boolean
): Promise<{ reading: HealthReading; alertCreated: HealthAlert | null }> {
  const evalRes = evaluateReading(input);
  const id = safeId('rd');
  const path = `patients/${patientId}/health_readings/${id}`;
  const payload = {
    ownerId: patientId,
    recordedAt: clamp(input.recordedAt, 40),
    source: 'manual' as const,
    systolic: Number(input.systolic),
    diastolic: Number(input.diastolic),
    heartRate: Number(input.heartRate),
    temperatureF: Number(input.temperatureF),
    spo2: Number(input.spo2),
    bloodSugar: Number(input.bloodSugar),
    notes: clamp(input.notes, 500),
    hasWarning: evalRes.hasWarning,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, `patients/${patientId}/health_readings`, id), payload);
    let alertCreated: HealthAlert | null = null;
    if (autoCreateAlert && evalRes.hasWarning) {
      alertCreated = await createHealthAlert({
        patientId,
        createdBy: patientId,
        category: evalRes.severity === 'critical' ? 'emergency' : 'health',
        severity: evalRes.severity,
        title:
          evalRes.severity === 'critical'
            ? 'Critical vital sign reading logged'
            : 'Vital sign reading outside typical range',
        message: `${evalRes.flags.join('; ')}. Recorded manually on ${new Date(
          input.recordedAt
        ).toLocaleString()}. Please re-check or consult a doctor if you feel unwell.`,
        source: 'vital_threshold',
      });
    }
    return {
      reading: { id, ...payload, createdAt: null, updatedAt: null },
      alertCreated,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteHealthReading(patientId: string, id: string): Promise<void> {
  const path = `patients/${patientId}/health_readings/${id}`;
  try {
    await deleteDoc(doc(db, `patients/${patientId}/health_readings`, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Seed Sample Readings (Explicit User Action, <= 6 docs) ----------
export async function seedSampleReadings(patientId: string): Promise<void> {
  const now = Date.now();
  const samples = [
    { daysAgo: 6, systolic: 118, diastolic: 76, heartRate: 72, temperatureF: 98.4, spo2: 99, bloodSugar: 96, notes: 'Morning fasting baseline' },
    { daysAgo: 5, systolic: 122, diastolic: 79, heartRate: 76, temperatureF: 98.6, spo2: 98, bloodSugar: 108, notes: 'After light walk' },
    { daysAgo: 4, systolic: 126, diastolic: 82, heartRate: 78, temperatureF: 98.8, spo2: 98, bloodSugar: 112, notes: 'Mid-week evening check' },
    { daysAgo: 2, systolic: 130, diastolic: 84, heartRate: 81, temperatureF: 99.0, spo2: 97, bloodSugar: 124, notes: 'Slightly tired after work' },
    { daysAgo: 1, systolic: 124, diastolic: 80, heartRate: 74, temperatureF: 98.5, spo2: 99, bloodSugar: 101, notes: 'Rested morning check' },
    { daysAgo: 0, systolic: 120, diastolic: 78, heartRate: 71, temperatureF: 98.4, spo2: 99, bloodSugar: 98, notes: 'Sample demo baseline entry' },
  ];
  const batch = writeBatch(db);
  for (let i = 0; i < samples.length; i += 1) {
    const s = samples[i];
    const recordedAt = new Date(now - s.daysAgo * 86400000).toISOString();
    const id = safeId(`sample_${i}`);
    const ref = doc(db, `patients/${patientId}/health_readings`, id);
    batch.set(ref, {
      ownerId: patientId,
      recordedAt,
      source: 'manual',
      systolic: s.systolic,
      diastolic: s.diastolic,
      heartRate: s.heartRate,
      temperatureF: s.temperatureF,
      spo2: s.spo2,
      bloodSugar: s.bloodSugar,
      notes: s.notes,
      hasWarning: evaluateReading(s).hasWarning,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `patients/${patientId}/health_readings`);
  }
}

// ---------- Alerts ----------
export async function listHealthAlerts(patientId: string): Promise<HealthAlert[]> {
  const path = `patients/${patientId}/alerts`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', patientId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<HealthAlert, 'id'>) }))
      .sort((a, b) => {
        const at = a.createdAt?.toMillis?.() ?? 0;
        const bt = b.createdAt?.toMillis?.() ?? 0;
        return bt - at;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createHealthAlert(params: {
  patientId: string;
  createdBy: string;
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  message: string;
  source: AlertSource;
}): Promise<HealthAlert> {
  const id = safeId('alt');
  const path = `patients/${params.patientId}/alerts/${id}`;
  const payload = {
    ownerId: params.patientId,
    category: params.category,
    severity: params.severity,
    title: clamp(params.title, 160),
    message: clamp(params.message, 1000),
    status: 'active' as const,
    source: params.source,
    createdBy: params.createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, `patients/${params.patientId}/alerts`, id), payload);
    return { id, ...payload, createdAt: null, updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAlertStatus(
  patientId: string,
  alertId: string,
  status: AlertStatus
): Promise<void> {
  const path = `patients/${patientId}/alerts/${alertId}`;
  try {
    await updateDoc(doc(db, `patients/${patientId}/alerts`, alertId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteHealthAlert(patientId: string, alertId: string): Promise<void> {
  const path = `patients/${patientId}/alerts/${alertId}`;
  try {
    await deleteDoc(doc(db, `patients/${patientId}/alerts`, alertId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Reports ----------
export async function listMedicalReports(patientId: string): Promise<MedicalReport[]> {
  const path = `patients/${patientId}/reports`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', patientId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MedicalReport, 'id'>) }))
      .sort((a, b) => b.recordedDate.localeCompare(a.recordedDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMedicalReport(params: {
  patientId: string;
  title: string;
  reportType: ReportType;
  summary: string;
  recordedDate: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
}): Promise<MedicalReport> {
  const id = safeId('rpt');
  const path = `patients/${params.patientId}/reports/${id}`;
  const payload = {
    ownerId: params.patientId,
    title: clamp(params.title, 160),
    reportType: params.reportType,
    summary: clamp(params.summary, 2000),
    recordedDate: clamp(params.recordedDate, 30),
    authorId: params.authorId,
    authorName: clamp(params.authorName, 120),
    authorRole: params.authorRole,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, `patients/${params.patientId}/reports`, id), payload);
    return { id, ...payload, createdAt: null, updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteMedicalReport(patientId: string, reportId: string): Promise<void> {
  const path = `patients/${patientId}/reports/${reportId}`;
  try {
    await deleteDoc(doc(db, `patients/${patientId}/reports`, reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Appointments ----------
export async function listAppointmentsForUser(
  uid: string,
  role: UserRole
): Promise<Appointment[]> {
  const path = 'appointments';
  try {
    const field = role === 'patient' ? 'patientId' : 'doctorId';
    const q = query(collection(db, path), where(field, '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, 'id'>) }))
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAppointment(params: {
  patientId: string;
  patientName: string;
  doctor: DoctorPublic;
  date: string;
  time: string;
  mode: AppointmentMode;
  reason: string;
  notes: string;
}): Promise<Appointment> {
  const id = safeId('apt');
  const path = `appointments/${id}`;
  const payload = {
    patientId: params.patientId,
    doctorId: params.doctor.uid,
    patientName: clamp(params.patientName, 120),
    doctorName: clamp(params.doctor.fullName, 120),
    doctorSpecialization: clamp(params.doctor.specialization, 120),
    date: clamp(params.date, 20),
    time: clamp(params.time, 20),
    mode: params.mode,
    reason: clamp(params.reason, 500),
    status: 'pending' as const,
    notes: clamp(params.notes, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'appointments', id), payload);
    return { id, ...payload, createdAt: null, updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAppointmentStatus(
  appointmentId: string,
  status: AppointmentStatus,
  notes: string
): Promise<void> {
  const path = `appointments/${appointmentId}`;
  try {
    await updateDoc(doc(db, 'appointments', appointmentId), {
      status,
      notes: clamp(notes, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- AI Chat Messages ----------
export async function listChatMessages(userId: string): Promise<ChatMessage[]> {
  const path = `users/${userId}/chat_messages`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', userId), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }))
      .sort((a, b) => {
        const at = a.createdAt?.toMillis?.() ?? Number(a.id.split('_')[1] || 0);
        const bt = b.createdAt?.toMillis?.() ?? Number(b.id.split('_')[1] || 0);
        return at - bt;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveChatMessage(
  userId: string,
  role: 'user' | 'assistant',
  content: string,
  emergencyFlag: boolean
): Promise<ChatMessage> {
  const id = safeId('msg');
  const path = `users/${userId}/chat_messages/${id}`;
  const payload = {
    ownerId: userId,
    role,
    content: clamp(content, 8000),
    emergencyFlag,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, `users/${userId}/chat_messages`, id), payload);
    return { id, ...payload, createdAt: null, updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clearChatMessages(userId: string, messages: ChatMessage[]): Promise<void> {
  if (messages.length === 0) return;
  const path = `users/${userId}/chat_messages`;
  try {
    const batch = writeBatch(db);
    for (const m of messages.slice(0, 400)) {
      batch.delete(doc(db, path, m.id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Emergency SOS Alerts (Real-time + Atomic Duplicate Lock) ----------
export async function fetchEmergencyNotificationConfig(): Promise<EmergencyNotificationConfig> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Authentication required to inspect notification configuration.');
  }
  const resp = await fetch('/api/emergency/config', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    throw new Error('Could not check notification channel status.');
  }
  return (await resp.json()) as EmergencyNotificationConfig;
}

export function subscribeEmergencyAlerts(
  uid: string,
  role: UserRole,
  onData: (items: EmergencyAlertRequest[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'emergency_alerts';
  const q =
    role === 'doctor'
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('patientId', '==', uid), limit(50));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<EmergencyAlertRequest, 'id'>) }))
        .sort((a, b) => b.triggeredAtIso.localeCompare(a.triggeredAtIso));
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        console.error('Emergency alert listener error:', error);
      }
    }
  );
}

export interface CreateEmergencySosParams {
  patient: PatientProfile;
  emergencyType: string;
  notes: string;
  locationSource: EmergencyLocationSource;
  latitude: number | null;
  longitude: number | null;
  locationAccuracyM: number | null;
  manualLocation: string;
}

export async function createEmergencySosAlert(params: CreateEmergencySosParams): Promise<{
  alert: EmergencyAlertRequest;
  companionAlert: HealthAlert;
}> {
  const alertId = safeId('sos');
  const triggeredAtIso = new Date().toISOString();
  const patientId = params.patient.uid;
  const lockRef = doc(db, `patients/${patientId}/emergency_lock`, 'active');
  const emergencyRef = doc(db, 'emergency_alerts', alertId);
  const companionRef = doc(db, `patients/${patientId}/alerts`, alertId);

  const payload = {
    patientId,
    patientName: clamp(params.patient.fullName, 120) || 'Patient',
    patientPhone: clamp(params.patient.phone, 30),
    patientEmail: clamp(params.patient.email, 160),
    bloodGroup: params.patient.bloodGroup,
    existingConditions: clamp(params.patient.existingConditions, 1000),
    currentProblem: clamp(params.patient.currentProblem, 1000),
    emergencyContactName: clamp(params.patient.emergencyContactName, 120),
    emergencyContactPhone: clamp(params.patient.emergencyContactPhone, 30),
    emergencyType: clamp(params.emergencyType, 80),
    notes: clamp(params.notes, 1000),
    locationSource: params.locationSource,
    latitude: params.locationSource === 'gps' ? params.latitude : null,
    longitude: params.locationSource === 'gps' ? params.longitude : null,
    locationAccuracyM: params.locationSource === 'gps' ? params.locationAccuracyM : null,
    manualLocation: params.locationSource === 'manual' ? clamp(params.manualLocation, 400) : '',
    triggeredAtIso,
    status: 'pending' as const,
    notificationChannelStatus: 'pending_dispatch' as const,
    notificationDetails: 'Dispatching emergency alert notifications...',
    respondedBy: '',
    respondedByName: '',
    responderNote: '',
    acknowledgedAtIso: '',
    resolvedAtIso: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const locationSummary =
    payload.locationSource === 'gps' && payload.latitude !== null && payload.longitude !== null
      ? `GPS: ${payload.latitude.toFixed(5)}, ${payload.longitude.toFixed(5)}`
      : `Manual location: ${payload.manualLocation}`;

  const companionPayload = {
    ownerId: patientId,
    category: 'emergency' as const,
    severity: 'critical' as const,
    title: `Emergency SOS: ${payload.emergencyType}`,
    message: `Alert ID ${alertId} submitted at ${new Date(triggeredAtIso).toLocaleString()}. ${locationSummary}. ${payload.notes ? `Notes: ${payload.notes}` : ''}`.trim(),
    status: 'active' as const,
    source: 'emergency_sos' as const,
    createdBy: patientId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await runTransaction(db, async (tx) => {
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists()) {
        const lockData = lockSnap.data() as { status?: string; activeAlertId?: string };
        if (lockData.status === 'active') {
          throw new Error(
            `DUPLICATE_ACTIVE_EMERGENCY:${lockData.activeAlertId || 'active'}`
          );
        }
      }

      tx.set(emergencyRef, payload);
      tx.set(companionRef, companionPayload);
      if (lockSnap.exists()) {
        tx.update(lockRef, {
          activeAlertId: alertId,
          status: 'active',
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(lockRef, {
          ownerId: patientId,
          activeAlertId: alertId,
          status: 'active',
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('DUPLICATE_ACTIVE_EMERGENCY:')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `emergency_alerts/${alertId}`);
  }

  // Call authenticated backend API to attempt real external notification delivery
  let finalStatus: EmergencyNotificationStatus = 'failed';
  let finalDetails = 'Could not reach notification API after saving alert.';
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      finalStatus = 'failed';
      finalDetails = 'Alert saved in database, but authentication token was unavailable for external notification.';
    } else {
      const resp = await fetch('/api/emergency/alert', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          alertId,
          patientId: payload.patientId,
          patientName: payload.patientName,
          patientPhone: payload.patientPhone,
          patientEmail: payload.patientEmail,
          bloodGroup: payload.bloodGroup,
          existingConditions: payload.existingConditions,
          currentProblem: payload.currentProblem,
          emergencyContactName: payload.emergencyContactName,
          emergencyContactPhone: payload.emergencyContactPhone,
          emergencyType: payload.emergencyType,
          notes: payload.notes,
          locationSource: payload.locationSource,
          latitude: payload.latitude,
          longitude: payload.longitude,
          locationAccuracyM: payload.locationAccuracyM,
          manualLocation: payload.manualLocation,
          triggeredAtIso: payload.triggeredAtIso,
        }),
      });
      const apiBody = (await resp.json().catch(() => ({}))) as {
        notificationChannelStatus?: EmergencyNotificationStatus;
        notificationDetails?: string;
        error?: string;
      };
      if (resp.ok && apiBody.notificationChannelStatus) {
        finalStatus = apiBody.notificationChannelStatus;
        finalDetails = clamp(apiBody.notificationDetails || 'Alert recorded.', 400);
      } else {
        finalStatus = 'failed';
        finalDetails = clamp(
          apiBody.error || `Notification API returned HTTP ${resp.status}.`,
          400
        );
      }
    }
  } catch {
    finalStatus = 'failed';
    finalDetails =
      'Alert saved inside Care Connect AI, but external notification API could not be reached.';
  }

  // Persist exact honest notification delivery status onto the emergency record
  try {
    await updateDoc(emergencyRef, {
      notificationChannelStatus: finalStatus,
      notificationDetails: finalDetails,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.error('Could not record notification delivery status:', err);
  }

  return {
    alert: {
      id: alertId,
      ...payload,
      notificationChannelStatus: finalStatus,
      notificationDetails: finalDetails,
      createdAt: null,
      updatedAt: null,
    },
    companionAlert: {
      id: alertId,
      ...companionPayload,
      createdAt: null,
      updatedAt: null,
    },
  };
}

export async function updateEmergencyAlertStatus(params: {
  alert: EmergencyAlertRequest;
  status: EmergencyAlertStatus;
  responderUid: string;
  responderName: string;
  responderNote: string;
}): Promise<{ externalDelivery?: string; externalError?: string }> {
  const emergencyRef = doc(db, 'emergency_alerts', params.alert.id);
  const lockRef = doc(db, `patients/${params.alert.patientId}/emergency_lock`, 'active');
  const nowIso = new Date().toISOString();
  const nextAck =
    params.alert.acknowledgedAtIso ||
    (params.status === 'acknowledged' || params.status === 'in_progress' || params.status === 'resolved'
      ? nowIso
      : '');
  const nextResolved = params.status === 'resolved' ? nowIso : '';

  try {
    await runTransaction(db, async (tx) => {
      const lockSnap = params.status === 'resolved' ? await tx.get(lockRef) : null;
      tx.update(emergencyRef, {
        status: params.status,
        respondedBy: params.responderUid,
        respondedByName: clamp(params.responderName, 120),
        responderNote: clamp(params.responderNote, 600),
        acknowledgedAtIso: nextAck,
        resolvedAtIso: nextResolved,
        updatedAt: serverTimestamp(),
      });
      if (params.status === 'resolved' && lockSnap && lockSnap.exists()) {
        const lockData = lockSnap.data() as { activeAlertId?: string; status?: string };
        if (lockData.activeAlertId === params.alert.id && lockData.status !== 'resolved') {
          tx.update(lockRef, {
            status: 'resolved',
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `emergency_alerts/${params.alert.id}`);
  }

  // Notify optional backend status webhook (non-blocking if not configured)
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return {};
    const resp = await fetch('/api/emergency/status', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        alertId: params.alert.id,
        patientId: params.alert.patientId,
        status: params.status,
        responderName: clamp(params.responderName, 120),
        responderNote: clamp(params.responderNote, 600),
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      externalDelivery?: string;
      error?: string;
    };
    return { externalDelivery: data.externalDelivery, externalError: data.error };
  } catch {
    return { externalDelivery: 'failed', externalError: 'Status webhook could not be reached.' };
  }
}
