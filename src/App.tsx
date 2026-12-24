import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Loader2, Menu } from 'lucide-react';
import { auth, googleProvider, isOfflineFirestoreError } from './lib/firebase';
import {
  addFamilyMember,
  addHealthReading,
  clearChatMessages,
  createAccessGrantByPatient,
  createAppointment,
  createEmergencySosAlert,
  createHealthAlert,
  createMedicalReport,
  createUserAccount,
  deleteAccessGrant,
  deleteFamilyMember,
  deleteHealthAlert,
  deleteHealthReading,
  deleteMedicalReport,
  fetchEmergencyNotificationConfig,
  getDoctorPrivate,
  getDoctorPublic,
  getPatientProfile,
  getUserAccount,
  listAccessGrantsForUser,
  listAppointmentsForUser,
  listChatMessages,
  listFamilyMembers,
  listHealthAlerts,
  listHealthReadings,
  listMedicalReports,
  listPublicDoctors,
  saveChatMessage,
  saveDoctorRegistration,
  savePatientRegistration,
  seedSampleReadings,
  subscribeEmergencyAlerts,
  updateAccessGrantStatus,
  updateAlertStatus,
  updateAppointmentStatus,
  updateEmergencyAlertStatus,
  updateFamilyMember,
  updateUserPreferences,
  type DoctorProfileInput,
  type PatientProfileInput,
} from './lib/firestoreApi';
import type {
  AccessGrant,
  AlertCategory,
  AlertSeverity,
  Appointment,
  AppointmentMode,
  ChatMessage,
  DoctorPrivate,
  DoctorPublic,
  EmergencyAlertRequest,
  EmergencyAlertStatus,
  EmergencyLocationSource,
  EmergencyNotificationConfig,
  FamilyMember,
  HealthAlert,
  HealthReading,
  MedicalReport,
  NavSection,
  PatientProfile,
  ReportType,
  ToastNotice,
  UserAccount,
  UserRole,
} from './lib/types';
import { AIChatPage } from './components/AIChatPage';
import { AlertsPage } from './components/AlertsPage';
import { AuthPortal } from './components/AuthPortal';
import { DoctorDashboard } from './components/DoctorDashboard';
import { DoctorRegistration } from './components/DoctorRegistration';
import { DoctorsPage } from './components/DoctorsPage';
import { EmergencyTestPage } from './components/EmergencyTestPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FamilyMembersPage } from './components/FamilyMembersPage';
import { HealthReadingsPage } from './components/HealthReadingsPage';
import { LandingPage } from './components/LandingPage';
import { PatientDashboard } from './components/PatientDashboard';
import { PatientRegistration } from './components/PatientRegistration';
import { PatientsPage } from './components/PatientsPage';
import { ReportsPage } from './components/ReportsPage';
import { SettingsPage } from './components/SettingsPage';
import { Sidebar } from './components/Sidebar';
import { ToastStack } from './components/Toast';

type AppView = 'landing' | 'auth' | 'register' | 'app';

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  patients: 'Patients',
  doctors: 'Doctors',
  family: 'Family Members',
  readings: 'Health Readings',
  alerts: 'Alerts',
  emergency: 'Emergency Alert',
  reports: 'Reports',
  chat: 'Chat with AI',
  settings: 'Settings',
};

function CareConnectApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [selectedPortalRole, setSelectedPortalRole] = useState<UserRole>('patient');
  const [view, setView] = useState<AppView>('landing');
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const signInInProgressRef = useRef(false);

  // Core user state
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [patientProfile, setPatientProfile] = useState<PatientProfile | null>(null);
  const [doctorPublic, setDoctorPublic] = useState<DoctorPublic | null>(null);
  const [doctorPrivate, setDoctorPrivate] = useState<DoctorPrivate | null>(null);

  // Workspace collections
  const [doctors, setDoctors] = useState<DoctorPublic[]>([]);
  const [grants, setGrants] = useState<AccessGrant[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [readings, setReadings] = useState<HealthReading[]>([]);
  const [alerts, setAlerts] = useState<HealthAlert[]>([]);
  const [reports, setReports] = useState<MedicalReport[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [emergencyAlerts, setEmergencyAlerts] = useState<EmergencyAlertRequest[]>([]);
  const [notificationConfig, setNotificationConfig] = useState<EmergencyNotificationConfig | null>(
    null
  );
  const seenEmergencyIdsRef = useRef<Set<string>>(new Set());
  const emergencyLoadedRef = useRef(false);

  // Doctor authorized patient caches (keyed by patientId, only for approved grants)
  const [authorizedProfiles, setAuthorizedProfiles] = useState<Record<string, PatientProfile>>({});
  const [authorizedReadings, setAuthorizedReadings] = useState<Record<string, HealthReading[]>>({});
  const [authorizedAlerts, setAuthorizedAlerts] = useState<Record<string, HealthAlert[]>>({});
  const [authorizedReports, setAuthorizedReports] = useState<Record<string, MedicalReport[]>>({});
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);

  const [notices, setNotices] = useState<ToastNotice[]>([]);

  const pushNotice = useCallback((type: ToastNotice['type'], message: string) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setNotices((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((n) => n.id !== id));
    }, 4500);
  }, []);

  const dismissNotice = useCallback((id: string) => {
    setNotices((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const loadWorkspaceData = useCallback(async (acc: UserAccount) => {
    setLoadingWorkspace(true);
    try {
      const [docsList, grantsList, aptsList, chatsList] = await Promise.all([
        listPublicDoctors(),
        listAccessGrantsForUser(acc.uid, acc.role),
        listAppointmentsForUser(acc.uid, acc.role),
        listChatMessages(acc.uid),
      ]);
      setDoctors(docsList);
      setGrants(grantsList);
      setAppointments(aptsList);
      setChatMessages(chatsList);

      if (acc.role === 'patient') {
        const [pProfile, fam, rds, alts, rpts] = await Promise.all([
          getPatientProfile(acc.uid),
          listFamilyMembers(acc.uid),
          listHealthReadings(acc.uid),
          listHealthAlerts(acc.uid),
          listMedicalReports(acc.uid),
        ]);
        setPatientProfile(pProfile);
        setFamilyMembers(fam);
        setReadings(rds);
        setAlerts(alts);
        setReports(rpts);
      } else {
        const [dPub, dPriv] = await Promise.all([
          getDoctorPublic(acc.uid),
          getDoctorPrivate(acc.uid),
        ]);
        setDoctorPublic(dPub);
        setDoctorPrivate(dPriv);

        const approved = grantsList.filter((g) => g.status === 'approved');
        const pMap: Record<string, PatientProfile> = {};
        const rMap: Record<string, HealthReading[]> = {};
        const aMap: Record<string, HealthAlert[]> = {};
        const rpMap: Record<string, MedicalReport[]> = {};

        await Promise.all(
          approved.map(async (g) => {
            const [p, r, a, rp] = await Promise.all([
              getPatientProfile(g.patientId),
              listHealthReadings(g.patientId),
              listHealthAlerts(g.patientId),
              listMedicalReports(g.patientId),
            ]);
            if (p) pMap[g.patientId] = p;
            rMap[g.patientId] = r;
            aMap[g.patientId] = a;
            rpMap[g.patientId] = rp;
          })
        );

        setAuthorizedProfiles(pMap);
        setAuthorizedReadings(rMap);
        setAuthorizedAlerts(aMap);
        setAuthorizedReports(rpMap);
        if (approved.length > 0) {
          setSelectedPatientId((prev) =>
            prev && approved.some((g) => g.patientId === prev) ? prev : approved[0].patientId
          );
        }
      }
    } catch (err) {
      console.error('Failed loading workspace:', err);
      pushNotice('error', 'Some workspace records could not be loaded. Please try again.');
    } finally {
      setLoadingWorkspace(false);
    }
  }, [pushNotice]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (signInInProgressRef.current) {
        setAuthReady(true);
        return;
      }
      if (!user) {
        setAccount(null);
        setPatientProfile(null);
        setDoctorPublic(null);
        setDoctorPrivate(null);
        setView((prev) => (prev === 'auth' ? 'auth' : 'landing'));
        setAuthReady(true);
        return;
      }

      try {
        let existingAccount: UserAccount | null;
        try {
          existingAccount = await getUserAccount(user.uid);
        } catch (firstErr) {
          if (isOfflineFirestoreError(firstErr)) {
            await new Promise((resolve) => window.setTimeout(resolve, 1500));
            existingAccount = await getUserAccount(user.uid);
          } else {
            throw firstErr;
          }
        }
        if (existingAccount) {
          setAccount(existingAccount);
          setSelectedPortalRole(existingAccount.role);
          if (existingAccount.onboardingComplete) {
            setView('app');
            await loadWorkspaceData(existingAccount);
          } else {
            setView('register');
          }
        } else {
          // Wait for explicit Patient / Doctor portal action so role is never guessed
          setAccount(null);
          setView('auth');
        }
      } catch (err) {
        if (isOfflineFirestoreError(err)) {
          console.warn('Auth hydration waiting for Firestore connectivity:', err);
          setAuthError(
            'Unable to reach the healthcare database right now. Check your internet connection or VPN/firewall and try signing in again.'
          );
        } else {
          console.error('Auth hydration error:', err);
          setAuthError('Could not load your account profile. Please try signing in again.');
        }
        setView('auth');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real-time Emergency SOS Alerts & notification channel configuration
  useEffect(() => {
    if (!account || !account.onboardingComplete) {
      setEmergencyAlerts([]);
      setNotificationConfig(null);
      seenEmergencyIdsRef.current = new Set();
      emergencyLoadedRef.current = false;
      return;
    }

    seenEmergencyIdsRef.current = new Set();
    emergencyLoadedRef.current = false;

    const unsub = subscribeEmergencyAlerts(
      account.uid,
      account.role,
      (items) => {
        if (emergencyLoadedRef.current && account.role === 'doctor') {
          const newPending = items.filter(
            (item) => item.status === 'pending' && !seenEmergencyIdsRef.current.has(item.id)
          );
          for (const alert of newPending) {
            pushNotice(
              'error',
              `New Emergency SOS from ${alert.patientName}: ${alert.emergencyType}. Open Emergency Alert to respond.`
            );
          }
        }
        seenEmergencyIdsRef.current = new Set(items.map((i) => i.id));
        emergencyLoadedRef.current = true;
        setEmergencyAlerts(items);
      },
      (err) => {
        console.error('Emergency alert subscription error:', err);
        pushNotice('error', 'Could not connect to live emergency alert updates.');
      }
    );

    fetchEmergencyNotificationConfig()
      .then((cfg) => setNotificationConfig(cfg))
      .catch(() => setNotificationConfig(null));

    return () => {
      unsub();
    };
  }, [account, pushNotice]);

  const handleSelectRoleFromLanding = (role: UserRole) => {
    setSelectedPortalRole(role);
    setAuthError(null);
    setView('auth');
  };

  const hydrateSignedInUser = async (user: User, role: UserRole) => {
    setFirebaseUser(user);
    const existingAcc = await getUserAccount(user.uid);
    if (existingAcc) {
      if (existingAcc.role !== role) {
        pushNotice(
          'info',
          `This account is registered as a ${existingAcc.role}. Opening your ${existingAcc.role} workspace.`
        );
      }
      setAccount(existingAcc);
      setSelectedPortalRole(existingAcc.role);
      if (existingAcc.onboardingComplete) {
        setActiveSection('dashboard');
        setView('app');
        await loadWorkspaceData(existingAcc);
      } else {
        setView('register');
      }
    } else {
      const created = await createUserAccount({
        uid: user.uid,
        role,
        fullName: user.displayName || user.phoneNumber || 'Care Connect User',
        email: user.email || '',
      });
      setAccount(created);
      setView('register');
    }
  };

  const handleGoogleSignIn = async (role: UserRole) => {
    setSelectedPortalRole(role);
    setAuthError(null);
    setAuthBusy(true);
    signInInProgressRef.current = true;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await hydrateSignedInUser(cred.user, role);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const rawMessage = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in window was closed before completing Google sign-in. Click the button again and choose your Google account.');
      } else if (code === 'auth/cancelled-popup-request') {
        // Ignore superseded popup requests when the user clicks again
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup was blocked by the browser. Please allow popups for this site and try again.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError('This domain is not authorized for Google Sign-In yet.');
      } else if (rawMessage.includes('Missing or insufficient permissions')) {
        console.error('Google sign-in flow failed:', err);
        setAuthError('Account profile permissions error. Please refresh and try signing in again.');
      } else {
        console.error('Google sign-in flow failed:', err);
        setAuthError('Unable to complete Google sign-in right now. Please try again.');
      }
    } finally {
      signInInProgressRef.current = false;
      setAuthBusy(false);
    }
  };

  const handlePhoneAuthStart = () => {
    setAuthError(null);
    signInInProgressRef.current = true;
  };

  const handlePhoneAuthSuccess = async (user: User, role: UserRole) => {
    setSelectedPortalRole(role);
    setAuthError(null);
    setAuthBusy(true);
    try {
      await hydrateSignedInUser(user, role);
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : '';
      console.error('Phone sign-in hydration failed:', err);
      if (rawMessage.includes('Missing or insufficient permissions')) {
        setAuthError('Account profile permissions error. Please refresh and try signing in again.');
      } else {
        setAuthError('Phone verified, but could not load your profile. Please try again.');
      }
    } finally {
      signInInProgressRef.current = false;
      setAuthBusy(false);
    }
  };

  const handlePhoneAuthFail = () => {
    signInInProgressRef.current = false;
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Sign-out error:', err);
    }
    setFirebaseUser(null);
    setAccount(null);
    setPatientProfile(null);
    setDoctorPublic(null);
    setDoctorPrivate(null);
    setDoctors([]);
    setGrants([]);
    setAppointments([]);
    setFamilyMembers([]);
    setReadings([]);
    setAlerts([]);
    setReports([]);
    setChatMessages([]);
    setEmergencyAlerts([]);
    setNotificationConfig(null);
    seenEmergencyIdsRef.current = new Set();
    emergencyLoadedRef.current = false;
    setAuthorizedProfiles({});
    setAuthorizedReadings({});
    setAuthorizedAlerts({});
    setAuthorizedReports({});
    setSelectedPatientId(null);
    setActiveSection('dashboard');
    setView('landing');
    pushNotice('info', 'You have been signed out safely.');
  };

  const handleSavePatientProfile = async (input: PatientProfileInput) => {
    if (!account) return;
    setSavingProfile(true);
    try {
      const isNew = !patientProfile;
      await savePatientRegistration(account.uid, input, isNew);
      const updatedAccount: UserAccount = {
        ...account,
        fullName: input.fullName,
        onboardingComplete: true,
      };
      setAccount(updatedAccount);
      setPatientProfile({
        uid: account.uid,
        ...input,
        createdAt: patientProfile?.createdAt ?? null,
        updatedAt: null,
      });
      if (isNew) {
        setView('app');
        setActiveSection('dashboard');
        await loadWorkspaceData(updatedAccount);
        pushNotice('success', 'Patient registration complete. Welcome to Care Connect AI!');
      } else {
        pushNotice('success', 'Patient profile updated successfully.');
      }
    } catch {
      pushNotice('error', 'Failed to save patient profile. Please check all required fields.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveDoctorProfile = async (input: DoctorProfileInput) => {
    if (!account) return;
    setSavingProfile(true);
    try {
      const isNew = !doctorPublic;
      await saveDoctorRegistration(account.uid, input, isNew);
      const updatedAccount: UserAccount = {
        ...account,
        fullName: input.fullName,
        onboardingComplete: true,
      };
      setAccount(updatedAccount);
      setDoctorPublic({
        uid: account.uid,
        fullName: input.fullName,
        gender: input.gender,
        qualification: input.qualification,
        university: input.university,
        specialization: input.specialization,
        hospital: input.hospital,
        yearsExperience: input.yearsExperience,
        availability: input.availability,
        acceptingPatients: input.acceptingPatients,
        createdAt: doctorPublic?.createdAt ?? null,
        updatedAt: null,
      });
      setDoctorPrivate({
        uid: account.uid,
        fullName: input.fullName,
        phone: input.phone,
        email: input.email,
        address: input.address,
        createdAt: doctorPrivate?.createdAt ?? null,
        updatedAt: null,
      });
      if (isNew) {
        setView('app');
        setActiveSection('dashboard');
        await loadWorkspaceData(updatedAccount);
        pushNotice('success', 'Doctor registration complete. Your workspace is ready!');
      } else {
        const docsList = await listPublicDoctors();
        setDoctors(docsList);
        pushNotice('success', 'Doctor profile updated successfully.');
      }
    } catch {
      pushNotice('error', 'Failed to save doctor profile. Please verify your entries.');
    } finally {
      setSavingProfile(false);
    }
  };

  // Family CRUD
  const handleAddFamily = async (
    input: Omit<FamilyMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!account) return;
    try {
      const created = await addFamilyMember(account.uid, input);
      setFamilyMembers((prev) => [...prev, created]);
      pushNotice('success', `${created.name} added to family members.`);
    } catch {
      pushNotice('error', 'Could not add family member.');
    }
  };

  const handleUpdateFamily = async (
    id: string,
    input: Omit<FamilyMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!account) return;
    try {
      await updateFamilyMember(account.uid, id, input);
      setFamilyMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...input } : m)));
      pushNotice('success', 'Family member details updated.');
    } catch {
      pushNotice('error', 'Could not update family member.');
    }
  };

  const handleDeleteFamily = async (id: string) => {
    if (!account) return;
    try {
      await deleteFamilyMember(account.uid, id);
      setFamilyMembers((prev) => prev.filter((m) => m.id !== id));
      pushNotice('info', 'Family member removed.');
    } catch {
      pushNotice('error', 'Could not remove family member.');
    }
  };

  // Health Readings
  const handleAddReading = async (input: {
    recordedAt: string;
    systolic: number;
    diastolic: number;
    heartRate: number;
    temperatureF: number;
    spo2: number;
    bloodSugar: number;
    notes: string;
  }) => {
    if (!account) return;
    try {
      const { reading, alertCreated } = await addHealthReading(
        account.uid,
        input,
        account.notifyThresholdAlerts
      );
      setReadings((prev) =>
        [reading, ...prev].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
      );
      if (alertCreated) {
        setAlerts((prev) => [alertCreated, ...prev]);
        pushNotice('info', 'Reading saved. A health alert was logged for an out-of-range value.');
      } else {
        pushNotice('success', 'Manual health reading recorded.');
      }
    } catch {
      pushNotice('error', 'Failed to save reading.');
    }
  };

  const handleDeleteReading = async (id: string) => {
    if (!account) return;
    try {
      await deleteHealthReading(account.uid, id);
      setReadings((prev) => prev.filter((r) => r.id !== id));
      pushNotice('info', 'Reading deleted.');
    } catch {
      pushNotice('error', 'Could not delete reading.');
    }
  };

  const handleSeedSamples = async () => {
    if (!account) return;
    setSeeding(true);
    try {
      await seedSampleReadings(account.uid);
      const updated = await listHealthReadings(account.uid);
      setReadings(updated);
      pushNotice('success', '6 sample baseline readings added for chart preview.');
    } catch {
      pushNotice('error', 'Could not load sample readings.');
    } finally {
      setSeeding(false);
    }
  };

  // Access grants & Doctor interactions
  const handleShareRecords = async (
    doctor: DoctorPublic,
    reason: string,
    status: 'pending' | 'approved'
  ) => {
    if (!account || !patientProfile) return;
    try {
      const grant = await createAccessGrantByPatient({
        patientId: account.uid,
        patientName: patientProfile.fullName,
        doctor,
        status,
        reason,
      });
      setGrants((prev) => [...prev.filter((g) => g.id !== grant.id), grant]);
      pushNotice(
        'success',
        status === 'approved'
          ? `Shared records with ${doctor.fullName}.`
          : `Consultation request sent to ${doctor.fullName}.`
      );
    } catch {
      pushNotice('error', 'Could not update record sharing.');
    }
  };

  const handleRespondGrant = async (
    grant: AccessGrant,
    status: 'approved' | 'declined' | 'revoked'
  ) => {
    if (!account) return;
    try {
      await updateAccessGrantStatus(grant.id, status);
      const nextGrants = grants.map((g) => (g.id === grant.id ? { ...g, status } : g));
      setGrants(nextGrants);
      if (account.role === 'doctor' && status === 'approved') {
        await loadWorkspaceData(account);
      }
      pushNotice('success', `Request marked as ${status}.`);
    } catch {
      pushNotice('error', 'Could not update access status.');
    }
  };

  const handleRevokeGrant = async (grant: AccessGrant) => {
    try {
      await deleteAccessGrant(grant.id);
      setGrants((prev) => prev.filter((g) => g.id !== grant.id));
      pushNotice('info', `Access removed for ${grant.doctorName}.`);
    } catch {
      pushNotice('error', 'Could not revoke access.');
    }
  };

  // Appointments
  const handleBookAppointment = async (params: {
    doctor: DoctorPublic;
    date: string;
    time: string;
    mode: AppointmentMode;
    reason: string;
    notes: string;
  }) => {
    if (!account || !patientProfile) return;
    try {
      const created = await createAppointment({
        patientId: account.uid,
        patientName: patientProfile.fullName,
        ...params,
      });
      setAppointments((prev) => [...prev, created]);
      pushNotice('success', `Appointment requested with ${params.doctor.fullName}.`);
    } catch {
      pushNotice('error', 'Could not book appointment.');
    }
  };

  const handleUpdateAppointment = async (
    apt: Appointment,
    status: 'confirmed' | 'completed' | 'cancelled'
  ) => {
    try {
      await updateAppointmentStatus(apt.id, status, apt.notes);
      setAppointments((prev) =>
        prev.map((item) => (item.id === apt.id ? { ...item, status } : item))
      );
      pushNotice('success', `Appointment marked as ${status}.`);
    } catch {
      pushNotice('error', 'Could not update appointment.');
    }
  };

  // Alerts
  const handleCreateAlert = async (params: {
    patientId: string;
    category: AlertCategory;
    severity: AlertSeverity;
    title: string;
    message: string;
  }) => {
    if (!account) return;
    const ownerId = account.role === 'doctor' ? params.patientId : account.uid;
    if (!ownerId) {
      pushNotice('error', 'Please select an authorized patient first.');
      return;
    }
    try {
      const created = await createHealthAlert({
        patientId: ownerId,
        createdBy: account.uid,
        category: params.category,
        severity: params.severity,
        title: params.title,
        message: params.message,
        source: account.role === 'doctor' ? 'doctor_advisory' : 'manual',
      });
      if (account.role === 'doctor') {
        setAuthorizedAlerts((prev) => ({
          ...prev,
          [ownerId]: [created, ...(prev[ownerId] || [])],
        }));
      } else {
        setAlerts((prev) => [created, ...prev]);
      }
      pushNotice('success', 'Alert saved inside Care Connect AI.');
    } catch {
      pushNotice('error', 'Could not create alert.');
    }
  };

  const handleUpdateAlertStatus = async (
    patientId: string,
    alertId: string,
    status: 'acknowledged' | 'resolved'
  ) => {
    try {
      await updateAlertStatus(patientId, alertId, status);
      setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, status } : a)));
      pushNotice('success', `Alert marked as ${status}.`);
    } catch {
      pushNotice('error', 'Could not update alert status.');
    }
  };

  const handleDeleteAlert = async (alertId: string) => {
    if (!account) return;
    try {
      await deleteHealthAlert(account.uid, alertId);
      setAlerts((prev) => prev.filter((a) => a.id !== alertId));
      pushNotice('info', 'Alert removed.');
    } catch {
      pushNotice('error', 'Could not delete alert.');
    }
  };

  const handleLogEmergencyDrill = async () => {
    if (!account || account.role !== 'patient') return;
    try {
      const created = await createHealthAlert({
        patientId: account.uid,
        createdBy: account.uid,
        category: 'family',
        severity: 'info',
        title: 'Emergency readiness test logged',
        message: `Local emergency readiness check run on ${new Date().toLocaleString()}. No external SMS or emergency dispatch was sent.`,
        source: 'emergency_drill',
      });
      setAlerts((prev) => [created, ...prev]);
    } catch {
      pushNotice('error', 'Could not log readiness test.');
    }
  };

  const handleTriggerEmergencySos = async (params: {
    emergencyType: string;
    notes: string;
    locationSource: EmergencyLocationSource;
    latitude: number | null;
    longitude: number | null;
    locationAccuracyM: number | null;
    manualLocation: string;
  }): Promise<{ ok: boolean; error?: string; alert?: EmergencyAlertRequest }> => {
    if (!account || account.role !== 'patient' || !patientProfile) {
      return {
        ok: false,
        error: 'Only authenticated patients with a completed profile can trigger an SOS alert.',
      };
    }

    try {
      const { alert, companionAlert } = await createEmergencySosAlert({
        patient: patientProfile,
        ...params,
      });
      setAlerts((prev) => [companionAlert, ...prev]);
      setEmergencyAlerts((prev) => [alert, ...prev.filter((a) => a.id !== alert.id)]);

      if (alert.notificationChannelStatus === 'sent') {
        pushNotice(
          'success',
          `Emergency alert ${alert.id} saved and external notifications delivered.`
        );
      } else if (alert.notificationChannelStatus === 'failed') {
        pushNotice(
          'error',
          `Emergency alert ${alert.id} saved in-app, but external notification failed: ${alert.notificationDetails}`
        );
      } else {
        pushNotice(
          'info',
          `Emergency alert ${alert.id} is live on the staff dashboard (in-app only; no external email/webhook configured).`
        );
      }
      return { ok: true, alert };
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message.startsWith('DUPLICATE_ACTIVE_EMERGENCY:')) {
        const existingId = message.split(':')[1] || 'active';
        const errorText = `Duplicate request blocked: you already have an open emergency alert (${existingId}). Wait until medical staff marks it Resolved.`;
        pushNotice('error', errorText);
        return { ok: false, error: errorText };
      }
      console.error('Emergency SOS trigger error:', err);
      const errorText = 'Could not submit emergency alert right now. Call 112 / 911 / 108 directly if urgent.';
      pushNotice('error', errorText);
      return { ok: false, error: errorText };
    }
  };

  const handleUpdateEmergencyStatus = async (
    alert: EmergencyAlertRequest,
    status: EmergencyAlertStatus,
    responderNote: string
  ) => {
    if (!account || account.role !== 'doctor') {
      pushNotice('error', 'Only authorized medical staff can update emergency alert status.');
      return;
    }
    try {
      const result = await updateEmergencyAlertStatus({
        alert,
        status,
        responderUid: account.uid,
        responderName: account.fullName,
        responderNote,
      });
      if (result.externalDelivery === 'failed') {
        pushNotice(
          'error',
          `Alert status updated to ${status.replace('_', ' ')}, but external status webhook failed: ${result.externalError || 'Delivery error.'}`
        );
      } else {
        pushNotice(
          'success',
          `Emergency alert ${alert.id} updated to ${status.replace('_', ' ')}.`
        );
      }
    } catch (err) {
      console.error('Emergency status update error:', err);
      pushNotice('error', 'Could not update emergency alert status.');
    }
  };

  // Reports
  const handleCreateReport = async (params: {
    patientId: string;
    title: string;
    reportType: ReportType;
    summary: string;
    recordedDate: string;
  }) => {
    if (!account) return;
    const ownerId = account.role === 'doctor' ? params.patientId : account.uid;
    if (!ownerId) {
      pushNotice('error', 'Please select an authorized patient first.');
      return;
    }
    try {
      const created = await createMedicalReport({
        patientId: ownerId,
        title: params.title,
        reportType: params.reportType,
        summary: params.summary,
        recordedDate: params.recordedDate,
        authorId: account.uid,
        authorName: account.fullName,
        authorRole: account.role,
      });
      if (account.role === 'doctor') {
        setAuthorizedReports((prev) => ({
          ...prev,
          [ownerId]: [created, ...(prev[ownerId] || [])],
        }));
      } else {
        setReports((prev) => [created, ...prev]);
      }
      pushNotice('success', 'Medical report saved.');
    } catch {
      pushNotice('error', 'Could not save medical report.');
    }
  };

  const handleDeleteReport = async (id: string) => {
    if (!account) return;
    try {
      await deleteMedicalReport(account.uid, id);
      setReports((prev) => prev.filter((r) => r.id !== id));
      pushNotice('info', 'Report removed.');
    } catch {
      pushNotice('error', 'Could not delete report.');
    }
  };

  // AI Health Assistant Chat
  const handleSendChatMessage = async (
    text: string,
    includeContext: boolean
  ): Promise<{ error?: string }> => {
    if (!account) return { error: 'Please sign in first.' };

    try {
      const optimisticUser = await saveChatMessage(account.uid, 'user', text, false);
      const updatedHistory = [...chatMessages, optimisticUser];
      setChatMessages(updatedHistory);

      const latestReading = readings[0] ?? null;
      const patientContext =
        includeContext && patientProfile
          ? {
              age: patientProfile.age,
              gender: patientProfile.gender,
              bloodGroup: patientProfile.bloodGroup,
              existingConditions: patientProfile.existingConditions || undefined,
              currentProblem: patientProfile.currentProblem || undefined,
              latestReadings: latestReading
                ? `BP ${latestReading.systolic}/${latestReading.diastolic} mmHg, HR ${latestReading.heartRate} bpm, Temp ${latestReading.temperatureF.toFixed(1)} °F, SpO2 ${latestReading.spo2}%, Blood Sugar ${latestReading.bloodSugar} mg/dL (manually entered)`
                : undefined,
            }
          : undefined;

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedHistory.slice(-18).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          patientContext,
        }),
      });
      const data = (await response.json()) as {
        reply?: string;
        emergencyFlag?: boolean;
        error?: string;
      };
      if (!response.ok || !data.reply) {
        return { error: data.error || 'Could not reach the AI Health Assistant.' };
      }
      const assistantMsg = await saveChatMessage(
        account.uid,
        'assistant',
        data.reply,
        Boolean(data.emergencyFlag)
      );
      setChatMessages((prev) => [...prev, assistantMsg]);
      return {};
    } catch (err) {
      console.error('AI chat error:', err);
      return { error: 'Could not save or send your message. Please try again.' };
    }
  };

  const handleClearChat = async () => {
    if (!account) return;
    try {
      await clearChatMessages(account.uid, chatMessages);
      setChatMessages([]);
      pushNotice('info', 'Chat history cleared.');
    } catch {
      pushNotice('error', 'Could not clear chat history.');
    }
  };

  // Settings
  const handleSavePreferences = async (
    prefs: Pick<
      UserAccount,
      | 'notifyThresholdAlerts'
      | 'notifyAppointments'
      | 'notifyFamilyLog'
      | 'shareVitalsWithAI'
      | 'defaultDoctorVisibility'
    >
  ) => {
    if (!account) return;
    try {
      await updateUserPreferences(account.uid, prefs);
      setAccount((prev) => (prev ? { ...prev, ...prefs } : prev));
      pushNotice('success', 'Settings saved.');
    } catch {
      pushNotice('error', 'Could not save settings.');
    }
  };

  const handleExportPersonalData = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      account: account
        ? { uid: account.uid, role: account.role, fullName: account.fullName, email: account.email }
        : null,
      patientProfile,
      doctorPublic,
      doctorPrivate,
      familyMembers,
      healthReadings: readings,
      alerts,
      reports,
      appointments,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'care-connect-ai-export.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    pushNotice('success', 'Personal data exported as JSON.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-[#0891B2]" />
          Loading Care Connect AI...
        </div>
      </div>
    );
  }

  if (view === 'landing' || (!firebaseUser && view !== 'auth')) {
    return (
      <>
        <LandingPage onSelectRole={handleSelectRoleFromLanding} />
        <ToastStack notices={notices} onDismiss={dismissNotice} />
      </>
    );
  }

  if (view === 'auth' || !firebaseUser || !account) {
    return (
      <>
        <AuthPortal
          role={selectedPortalRole}
          authError={authError}
          busy={authBusy}
          onSwitchRole={(r) => {
            setSelectedPortalRole(r);
            setAuthError(null);
          }}
          onBackHome={() => setView('landing')}
          onGoogleSignIn={(r) => void handleGoogleSignIn(r)}
          onPhoneAuthStart={handlePhoneAuthStart}
          onPhoneAuthSuccess={handlePhoneAuthSuccess}
          onPhoneAuthFail={handlePhoneAuthFail}
        />
        <ToastStack notices={notices} onDismiss={dismissNotice} />
      </>
    );
  }

  if (view === 'register' || !account.onboardingComplete) {
    return (
      <>
        {account.role === 'patient' ? (
          <PatientRegistration
            defaultName={
              account.fullName && account.fullName !== firebaseUser.phoneNumber
                ? account.fullName
                : firebaseUser.displayName || ''
            }
            defaultEmail={account.email || firebaseUser.email || ''}
            defaultPhone={firebaseUser.phoneNumber || ''}
            saving={savingProfile}
            onSubmit={handleSavePatientProfile}
            onLogout={() => void handleLogout()}
          />
        ) : (
          <DoctorRegistration
            defaultName={
              account.fullName && account.fullName !== firebaseUser.phoneNumber
                ? account.fullName
                : firebaseUser.displayName || ''
            }
            defaultEmail={account.email || firebaseUser.email || ''}
            defaultPhone={firebaseUser.phoneNumber || ''}
            saving={savingProfile}
            onSubmit={handleSaveDoctorProfile}
            onLogout={() => void handleLogout()}
          />
        )}
        <ToastStack notices={notices} onDismiss={dismissNotice} />
      </>
    );
  }

  const allDoctorAlerts = Object.values(authorizedAlerts).flat();
  const allDoctorReports = Object.values(authorizedReports).flat();
  const activeAlertCount =
    account.role === 'patient'
      ? alerts.filter((a) => a.status === 'active').length
      : allDoctorAlerts.filter((a) => a.status === 'active').length;
  const pendingRequestCount =
    account.role === 'doctor'
      ? grants.filter((g) => g.status === 'pending' && g.requestedBy === 'patient').length
      : 0;
  const activeEmergencyCount =
    account.role === 'doctor'
      ? emergencyAlerts.filter((a) => a.status !== 'resolved').length
      : emergencyAlerts.some((a) => a.status !== 'resolved')
        ? 1
        : 0;

  return (
    <div className="min-h-screen bg-[#F4F7FA] flex">
      <Sidebar
        role={account.role}
        userName={account.fullName}
        activeSection={activeSection}
        onSelect={setActiveSection}
        onLogout={() => void handleLogout()}
        alertCount={activeAlertCount}
        pendingRequestCount={pendingRequestCount}
        emergencyAlertCount={activeEmergencyCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-20 h-[68px] bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-400 hidden sm:inline">Care Connect AI</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-bold text-[#0B172A] truncate">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-slate-500 hidden sm:inline">
              {account.role === 'doctor' ? 'Doctor' : 'Patient'} · {account.fullName}
            </span>
            <button
              type="button"
              onClick={() => setActiveSection('chat')}
              className="px-3.5 py-2 rounded-lg bg-[#0B172A] text-white text-xs font-semibold hover:bg-[#11223D] transition-colors whitespace-nowrap shrink-0"
            >
              Ask AI Assistant
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto">
          {loadingWorkspace ? (
            <div className="py-24 flex items-center justify-center gap-3 text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-[#0891B2]" />
              Loading your Care Connect AI records...
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' &&
                (account.role === 'patient' && patientProfile ? (
                  <PatientDashboard
                    profile={patientProfile}
                    readings={readings}
                    alerts={alerts}
                    appointments={appointments}
                    reports={reports}
                    grants={grants}
                    onNavigate={setActiveSection}
                    onSeedSamples={handleSeedSamples}
                    seeding={seeding}
                  />
                ) : account.role === 'doctor' && doctorPublic ? (
                  <DoctorDashboard
                    doctorPublic={doctorPublic}
                    doctorPrivate={doctorPrivate}
                    grants={grants}
                    appointments={appointments}
                    authorizedAlerts={allDoctorAlerts}
                    authorizedReports={allDoctorReports}
                    emergencyAlerts={emergencyAlerts}
                    onUpdateEmergencyStatus={handleUpdateEmergencyStatus}
                    onRespondGrant={handleRespondGrant}
                    onUpdateAppointment={handleUpdateAppointment}
                    onOpenPatient={(id) => {
                      setSelectedPatientId(id);
                      setActiveSection('patients');
                    }}
                    onNavigate={setActiveSection}
                  />
                ) : null)}

              {activeSection === 'patients' && (
                <PatientsPage
                  role={account.role}
                  ownProfile={patientProfile}
                  grants={grants}
                  authorizedProfiles={authorizedProfiles}
                  authorizedReadings={authorizedReadings}
                  authorizedAlerts={authorizedAlerts}
                  authorizedReports={authorizedReports}
                  selectedPatientId={selectedPatientId}
                  onSelectPatient={setSelectedPatientId}
                  onRespondGrant={handleRespondGrant}
                  onRevokeGrant={handleRevokeGrant}
                />
              )}

              {activeSection === 'doctors' && (
                <DoctorsPage
                  role={account.role}
                  currentUserId={account.uid}
                  doctors={doctors}
                  grants={grants}
                  onShareRecords={handleShareRecords}
                  onRevokeGrant={handleRevokeGrant}
                  onBookAppointment={handleBookAppointment}
                />
              )}

              {activeSection === 'family' && (
                <FamilyMembersPage
                  role={account.role}
                  members={familyMembers}
                  onAdd={handleAddFamily}
                  onUpdate={handleUpdateFamily}
                  onDelete={handleDeleteFamily}
                />
              )}

              {activeSection === 'readings' && (
                <HealthReadingsPage
                  role={account.role}
                  patientName={patientProfile?.fullName || account.fullName}
                  readings={readings}
                  grants={grants}
                  authorizedReadings={authorizedReadings}
                  selectedPatientId={selectedPatientId}
                  onSelectPatient={setSelectedPatientId}
                  onAddReading={handleAddReading}
                  onDeleteReading={handleDeleteReading}
                  onSeedSamples={handleSeedSamples}
                  seeding={seeding}
                />
              )}

              {activeSection === 'alerts' && (
                <AlertsPage
                  role={account.role}
                  alerts={alerts}
                  grants={grants}
                  authorizedAlerts={authorizedAlerts}
                  onCreateAlert={handleCreateAlert}
                  onUpdateStatus={handleUpdateAlertStatus}
                  onDeleteAlert={handleDeleteAlert}
                />
              )}

              {activeSection === 'emergency' && (
                <EmergencyTestPage
                  role={account.role}
                  profile={patientProfile}
                  familyMembers={familyMembers}
                  emergencyAlerts={emergencyAlerts}
                  notificationConfig={notificationConfig}
                  onTriggerSos={handleTriggerEmergencySos}
                  onUpdateEmergencyStatus={handleUpdateEmergencyStatus}
                  onLogDrill={handleLogEmergencyDrill}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'reports' && (
                <ReportsPage
                  role={account.role}
                  ownProfile={patientProfile}
                  ownReadings={readings}
                  ownReports={reports}
                  grants={grants}
                  authorizedProfiles={authorizedProfiles}
                  authorizedReadings={authorizedReadings}
                  authorizedReports={authorizedReports}
                  onCreateReport={handleCreateReport}
                  onDeleteReport={handleDeleteReport}
                />
              )}

              {activeSection === 'chat' && (
                <AIChatPage
                  messages={chatMessages}
                  profile={patientProfile}
                  latestReading={readings[0] ?? null}
                  shareVitalsWithAI={account.shareVitalsWithAI}
                  onSendMessage={handleSendChatMessage}
                  onClearChat={handleClearChat}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'settings' && (
                <SettingsPage
                  account={account}
                  patientProfile={patientProfile}
                  doctorPublic={doctorPublic}
                  doctorPrivate={doctorPrivate}
                  savingProfile={savingProfile}
                  onSavePatientProfile={handleSavePatientProfile}
                  onSaveDoctorProfile={handleSaveDoctorProfile}
                  onSavePreferences={handleSavePreferences}
                  onExportPersonalData={handleExportPersonalData}
                  onLogout={() => void handleLogout()}
                />
              )}
            </>
          )}
        </main>
      </div>

      <ToastStack notices={notices} onDismiss={dismissNotice} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CareConnectApp />
    </ErrorBoundary>
  );
}
