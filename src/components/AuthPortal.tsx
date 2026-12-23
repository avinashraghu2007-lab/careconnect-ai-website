import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import { ArrowLeft, Loader2, Phone, ShieldCheck, Stethoscope, UserRound } from 'lucide-react';
import { auth } from '../lib/firebase';
import type { UserRole } from '../lib/types';
import { DOCTOR_PORTAL_IMAGE, PATIENT_PORTAL_IMAGE } from '../lib/vitals';
import { BrandLogo } from './BrandLogo';

interface AuthPortalProps {
  role: UserRole;
  authError: string | null;
  busy: boolean;
  onSwitchRole: (role: UserRole) => void;
  onBackHome: () => void;
  onGoogleSignIn: (role: UserRole) => void;
  onPhoneAuthStart: () => void;
  onPhoneAuthSuccess: (user: User, role: UserRole) => Promise<void>;
  onPhoneAuthFail: () => void;
}

const formatPhoneInput = (raw: string): string => {
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return cleaned;
  // Default 10-digit numbers to +91 for convenience while still allowing any E.164 code
  if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`;
  return `+${cleaned}`;
};

export function AuthPortal({
  role,
  authError,
  busy,
  onSwitchRole,
  onBackHome,
  onGoogleSignIn,
  onPhoneAuthStart,
  onPhoneAuthSuccess,
  onPhoneAuthFail,
}: AuthPortalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [phoneStep, setPhoneStep] = useState<'none' | 'enter_phone' | 'enter_otp'>('none');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneNotice, setPhoneNotice] = useState<string | null>(null);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const recaptchaContainerId = 'cc-phone-recaptcha';

  const clearRecaptcha = () => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore already-cleared widget errors
      }
      recaptchaRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearRecaptcha();
    };
  }, []);

  const isDoctor = role === 'doctor';
  const combinedBusy = busy || phoneBusy;
  const visibleError = phoneError || authError;

  const resetPhoneFlow = () => {
    clearRecaptcha();
    confirmationRef.current = null;
    setPhoneStep('none');
    setOtpCode('');
    setPhoneError(null);
    setPhoneNotice(null);
  };

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    const formatted = formatPhoneInput(phoneNumber);
    if (!/^\+[1-9]\d{7,14}$/.test(formatted)) {
      setPhoneError('Enter a valid phone number with country code (e.g. +91 9876543210 or +1 5551234567).');
      return;
    }

    setPhoneError(null);
    setPhoneNotice(null);
    setPhoneBusy(true);
    try {
      clearRecaptcha();
      const verifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
        size: 'invisible',
      });
      recaptchaRef.current = verifier;
      const result = await signInWithPhoneNumber(auth, formatted, verifier);
      confirmationRef.current = result;
      setPhoneNumber(formatted);
      setOtpCode('');
      setPhoneStep('enter_otp');
      setPhoneNotice(`Verification code sent to ${formatted}.`);
    } catch (err: unknown) {
      clearRecaptcha();
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setPhoneError(
          'Phone Sign-In is not enabled in Firebase Console yet. Enable it under Authentication > Sign-in method > Phone, or use Continue with Google.'
        );
      } else if (code === 'auth/invalid-phone-number') {
        setPhoneError('That phone number format looks invalid. Include your country code, e.g. +91 9876543210.');
      } else if (code === 'auth/too-many-requests') {
        setPhoneError('Too many verification attempts. Please wait a few minutes and try again.');
      } else if (code === 'auth/captcha-check-failed' || code === 'auth/unauthorized-domain') {
        setPhoneError('Phone verification domain check failed. Ensure this app domain is authorized in Firebase Authentication settings.');
      } else if (code === 'auth/quota-exceeded') {
        setPhoneError('SMS verification quota has been reached for now. Please use Continue with Google.');
      } else if (code === 'auth/billing-not-enabled') {
        setPhoneError('Real SMS OTP requires Firebase Blaze plan (or test phone numbers configured in Firebase Console).');
      } else {
        setPhoneError('Could not send OTP right now. Please double-check the number or try Continue with Google.');
      }
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    const cleanOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setPhoneError('Enter the 6-digit verification code sent to your phone.');
      return;
    }
    if (!confirmationRef.current) {
      setPhoneError('Verification session expired. Please request a new OTP.');
      setPhoneStep('enter_phone');
      return;
    }

    setPhoneError(null);
    setPhoneBusy(true);
    onPhoneAuthStart();
    try {
      const cred = await confirmationRef.current.confirm(cleanOtp);
      clearRecaptcha();
      await onPhoneAuthSuccess(cred.user, role);
    } catch (err: unknown) {
      onPhoneAuthFail();
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/invalid-verification-code') {
        setPhoneError('Incorrect 6-digit OTP code. Please check and try again.');
      } else if (code === 'auth/code-expired') {
        setPhoneError('That OTP code has expired. Request a new code.');
        setPhoneStep('enter_phone');
      } else {
        setPhoneError('Could not verify the OTP right now. Please try again.');
      }
    } finally {
      setPhoneBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] flex flex-col lg:flex-row">
      {/* Left dark navy editorial panel */}
      <div className="lg:w-[46%] bg-[#0B172A] text-white flex flex-col justify-between p-8 lg:p-12">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to home
          </button>
          <div className="mb-8">
            <BrandLogo variant="dark" />
          </div>
          <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight leading-tight mb-4">
            {isDoctor ? 'Doctor Portal' : 'Patient Portal'}
          </h1>
          <p className="text-slate-300 text-sm leading-relaxed max-w-md mb-8">
            {isDoctor
              ? 'Sign in or register as a healthcare provider to review patient requests, inspect authorized health histories, manage appointments, and log clinical notes.'
              : 'Sign in or register your personal profile to track vitals, manage family emergency contacts, share records on your terms, and consult the AI Health Assistant.'}
          </p>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl overflow-hidden border border-white/10 aspect-[16/9] bg-[#11223D]">
            <img
              src={isDoctor ? DOCTOR_PORTAL_IMAGE : PATIENT_PORTAL_IMAGE}
              alt={isDoctor ? 'Doctor holding medical tablet' : 'Patient reviewing health readings on tablet'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex items-start gap-3 text-xs text-slate-300">
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Accounts are secured with Google Sign-In or Phone OTP verification and isolated by
              role-based Firestore security rules. Private records require explicit patient approval
              before a doctor can view them.
            </p>
          </div>
        </div>
      </div>

      {/* Right clean auth panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-7 sm:p-9">
          {/* Role selector tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                onSwitchRole('patient');
                setPhoneError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                !isDoctor
                  ? 'bg-white text-[#0B172A] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B172A]'
              }`}
            >
              <UserRound className="w-4 h-4" />
              Patient
            </button>
            <button
              type="button"
              onClick={() => {
                onSwitchRole('doctor');
                setPhoneError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isDoctor
                  ? 'bg-white text-[#0B172A] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B172A]'
              }`}
            >
              <Stethoscope className="w-4 h-4" />
              Doctor
            </button>
          </div>

          {/* Login vs Register toggle */}
          <div className="flex items-center gap-6 border-b border-slate-200 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setPhoneError(null);
              }}
              className={`pb-3 text-sm font-semibold border-b-2 -mb-px transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'border-[#0891B2] text-[#0B172A]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {isDoctor ? 'Doctor Login' : 'Patient Login'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setPhoneError(null);
              }}
              className={`pb-3 text-sm font-semibold border-b-2 -mb-px transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'border-[#0891B2] text-[#0B172A]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {isDoctor ? 'Doctor Registration' : 'Patient Registration'}
            </button>
          </div>

          <h2 className="font-display text-xl font-bold text-[#0B172A] mb-2">
            {mode === 'login'
              ? `Sign in as ${isDoctor ? 'a Doctor' : 'a Patient'}`
              : `Create your ${isDoctor ? 'Doctor' : 'Patient'} profile`}
          </h2>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">
            {mode === 'login'
              ? 'Continue with your Google account or phone number to open your Care Connect AI dashboard.'
              : isDoctor
                ? 'Verify with Google or phone number, then complete the doctor registration form with your medical qualification, specialization, and availability.'
                : 'Verify with Google or phone number, then complete the detailed patient registration form with your medical history and emergency contact details.'}
          </p>

          {visibleError && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 leading-relaxed">
              {visibleError}
            </div>
          )}

          {phoneNotice && !visibleError && (
            <div className="mb-5 p-3.5 rounded-xl bg-cyan-50 border border-cyan-200 text-sm text-cyan-900">
              {phoneNotice}
            </div>
          )}

          {/* Google Sign-In Button */}
          <button
            type="button"
            disabled={combinedBusy}
            onClick={() => {
              resetPhoneFlow();
              onGoogleSignIn(role);
            }}
            className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-xl bg-[#0B172A] text-white text-sm font-semibold hover:bg-[#11223D] disabled:opacity-60 transition-colors min-h-[48px]"
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Connecting account...
              </>
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8.7 12 .7 7.4.7 3.5 3.3 1.6 7.1l3.6 2.8C6.1 7.1 8.8 5 12 5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.2 14.1c-.2-.6-.4-1.3-.4-2.1s.1-1.4.4-2.1L1.6 7.1C.6 9.1 0 11.4 0 12s.6 3.5 1.6 5l3.6-2.9z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23.3c3.2 0 5.9-1.1 7.9-2.9l-3.7-2.9c-1.1.7-2.5 1.2-4.2 1.2-3.2 0-5.9-2.2-6.8-5.1l-3.6 2.9C3.5 20.6 7.4 23.3 12 23.3z"
                  />
                </svg>
                {mode === 'login' ? 'Continue with Google' : 'Verify & Register with Google'}
              </>
            )}
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3 my-4">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="text-xs font-medium text-slate-400">or</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          {/* Phone Sign-In Trigger / Inline OTP Flow */}
          {phoneStep === 'none' && (
            <button
              type="button"
              disabled={combinedBusy}
              onClick={() => {
                setPhoneError(null);
                setPhoneNotice(null);
                setPhoneStep('enter_phone');
              }}
              className="w-full flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl bg-white border border-slate-300 text-[#0B172A] text-sm font-semibold hover:border-[#0891B2] hover:bg-cyan-50/40 disabled:opacity-60 transition-colors min-h-[48px]"
            >
              <Phone className="w-4 h-4 text-[#0891B2]" />
              {mode === 'login' ? 'Sign in with Phone Number' : 'Register with Phone Number'}
            </button>
          )}

          {phoneStep === 'enter_phone' && (
            <form onSubmit={handleSendOtp} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Mobile number (with country code)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    autoFocus
                    value={phoneNumber}
                    onChange={(e) => {
                      setPhoneNumber(e.target.value);
                      setPhoneError(null);
                    }}
                    placeholder="+91 9876543210"
                    className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-slate-300 text-sm text-[#0B172A] font-mono focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-[#0891B2]"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  10-digit numbers default to +91. Add your country code (e.g. +1) for other regions.
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={phoneBusy}
                  onClick={resetPhoneFlow}
                  className="px-4 py-3 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={combinedBusy || !phoneNumber.trim()}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] disabled:opacity-60 transition-colors"
                >
                  {phoneBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {phoneBusy ? 'Sending OTP...' : 'Send OTP'}
                </button>
              </div>
            </form>
          )}

          {phoneStep === 'enter_otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Enter 6-digit OTP
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  autoFocus
                  value={otpCode}
                  onChange={(e) => {
                    setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    setPhoneError(null);
                  }}
                  placeholder="123456"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-center text-lg font-mono tracking-[0.35em] text-[#0B172A] focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-[#0891B2]"
                />
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={phoneBusy}
                  onClick={() => {
                    clearRecaptcha();
                    setOtpCode('');
                    setPhoneError(null);
                    setPhoneNotice(null);
                    setPhoneStep('enter_phone');
                  }}
                  className="px-4 py-3 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                >
                  Change number
                </button>
                <button
                  type="submit"
                  disabled={combinedBusy || otpCode.length !== 6}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] disabled:opacity-60 transition-colors"
                >
                  {phoneBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {phoneBusy ? 'Verifying...' : 'Verify & Continue'}
                </button>
              </div>
            </form>
          )}

          {/* Mount container for Firebase invisible reCAPTCHA */}
          <div id={recaptchaContainerId} />

          <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 space-y-1.5">
            <p className="font-medium text-slate-700">What happens after verification?</p>
            <p>
              {mode === 'register'
                ? isDoctor
                  ? 'You will fill out your medical qualification, university, specialization, hospital, experience, and clinic availability.'
                  : 'You will fill out your age, blood group, health concerns, symptoms, family details, and emergency contact.'
                : 'Returning users go straight to their dashboard. New accounts are guided through the full registration form.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
