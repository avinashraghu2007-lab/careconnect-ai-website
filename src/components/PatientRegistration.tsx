import { type FormEvent, useState } from 'react';
import { Loader2, LogOut, ShieldCheck } from 'lucide-react';
import type { PatientProfileInput } from '../lib/firestoreApi';
import type { BloodGroup, GenderOption, PatientProfile } from '../lib/types';
import { calculateAgeFromDob } from '../lib/vitals';
import { BrandLogo } from './BrandLogo';

interface PatientRegistrationProps {
  defaultName: string;
  defaultEmail: string;
  defaultPhone?: string;
  existing?: PatientProfile | null;
  saving: boolean;
  onSubmit: (input: PatientProfileInput) => Promise<void>;
  onLogout?: () => void;
  embedded?: boolean;
}

const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];
const GENDERS: GenderOption[] = ['Male', 'Female', 'Other', 'Prefer not to say'];

export function PatientRegistration({
  defaultName,
  defaultEmail,
  defaultPhone = '',
  existing,
  saving,
  onSubmit,
  onLogout,
  embedded = false,
}: PatientRegistrationProps) {
  const [form, setForm] = useState<PatientProfileInput>({
    fullName: existing?.fullName || defaultName,
    age: existing?.age ?? 25,
    dateOfBirth: existing?.dateOfBirth || '',
    gender: existing?.gender || 'Prefer not to say',
    phone: existing?.phone || defaultPhone,
    email: existing?.email || defaultEmail,
    address: existing?.address || '',
    bloodGroup: existing?.bloodGroup || 'Unknown',
    existingConditions: existing?.existingConditions || '',
    currentProblem: existing?.currentProblem || '',
    symptoms: existing?.symptoms || '',
    familyDetails: existing?.familyDetails || '',
    emergencyContactName: existing?.emergencyContactName || '',
    emergencyContactPhone: existing?.emergencyContactPhone || '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const update = <K extends keyof PatientProfileInput>(key: K, value: PatientProfileInput[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'dateOfBirth' && typeof value === 'string') {
        const computed = calculateAgeFromDob(value);
        if (computed !== null) {
          next.age = computed;
        }
      }
      return next;
    });
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!form.fullName.trim()) next.fullName = 'Full name is required.';
    if (!Number.isFinite(Number(form.age)) || form.age < 0 || form.age > 130) {
      next.age = 'Enter a valid age between 0 and 130.';
    }
    if (!form.dateOfBirth.trim()) next.dateOfBirth = 'Date of birth is required.';
    if (!form.phone.trim() || form.phone.trim().length < 7) {
      next.phone = 'Enter a valid phone number.';
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (!form.address.trim()) next.address = 'Address is required.';
    if (!form.emergencyContactName.trim()) {
      next.emergencyContactName = 'Emergency contact name is required.';
    }
    if (!form.emergencyContactPhone.trim() || form.emergencyContactPhone.trim().length < 7) {
      next.emergencyContactPhone = 'Enter a valid emergency contact phone number.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    await onSubmit(form);
  };

  const inputClass = (field: string) =>
    `w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-[#0B172A] focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-[#0891B2] transition-colors ${
      errors[field] ? 'border-rose-400' : 'border-slate-300'
    }`;

  const formBody = (
    <form onSubmit={handleSubmit} className="space-y-8" noValidate>
      <div>
        <h3 className="font-display text-base font-semibold text-[#0B172A] mb-4 pb-2 border-b border-slate-200">
          Personal details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Full name *
            </label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => update('fullName', e.target.value)}
              placeholder="e.g., Priya Nair"
              className={inputClass('fullName')}
            />
            {errors.fullName && <p className="text-xs text-rose-600 mt-1">{errors.fullName}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Date of birth *
            </label>
            <input
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => update('dateOfBirth', e.target.value)}
              className={inputClass('dateOfBirth')}
            />
            {errors.dateOfBirth && (
              <p className="text-xs text-rose-600 mt-1">{errors.dateOfBirth}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Age *</label>
            <input
              type="number"
              min={0}
              max={130}
              value={form.age}
              onChange={(e) => update('age', Number(e.target.value))}
              className={`${inputClass('age')} tabular-nums`}
            />
            {errors.age && <p className="text-xs text-rose-600 mt-1">{errors.age}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Gender</label>
            <select
              value={form.gender}
              onChange={(e) => update('gender', e.target.value as GenderOption)}
              className={inputClass('gender')}
            >
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Blood group</label>
            <select
              value={form.bloodGroup}
              onChange={(e) => update('bloodGroup', e.target.value as BloodGroup)}
              className={inputClass('bloodGroup')}
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Phone number *
            </label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => update('phone', e.target.value)}
              placeholder="+1 555 234 5678"
              className={inputClass('phone')}
            />
            {errors.phone && <p className="text-xs text-rose-600 mt-1">{errors.phone}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Email *</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              placeholder="name@example.com"
              className={inputClass('email')}
            />
            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email}</p>}
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Address *</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => update('address', e.target.value)}
              placeholder="Street address, city, state, postal code"
              className={inputClass('address')}
            />
            {errors.address && <p className="text-xs text-rose-600 mt-1">{errors.address}</p>}
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-display text-base font-semibold text-[#0B172A] mb-4 pb-2 border-b border-slate-200">
          Health information
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Existing medical conditions
            </label>
            <textarea
              rows={2}
              value={form.existingConditions}
              onChange={(e) => update('existingConditions', e.target.value)}
              placeholder="e.g., Hypertension, Type 2 diabetes, asthma, or None"
              className={inputClass('existingConditions')}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Current health problem
            </label>
            <textarea
              rows={2}
              value={form.currentProblem}
              onChange={(e) => update('currentProblem', e.target.value)}
              placeholder="Briefly describe your main concern today"
              className={inputClass('currentProblem')}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Symptoms</label>
            <textarea
              rows={2}
              value={form.symptoms}
              onChange={(e) => update('symptoms', e.target.value)}
              placeholder="e.g., Mild fever, fatigue, headache since yesterday"
              className={inputClass('symptoms')}
            />
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-display text-base font-semibold text-[#0B172A] mb-4 pb-2 border-b border-slate-200">
          Family &amp; emergency contact
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Family member details
            </label>
            <textarea
              rows={2}
              value={form.familyDetails}
              onChange={(e) => update('familyDetails', e.target.value)}
              placeholder="Names, relationships, or notes (you can add individual cards under Family Members later)"
              className={inputClass('familyDetails')}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Emergency contact name *
            </label>
            <input
              type="text"
              value={form.emergencyContactName}
              onChange={(e) => update('emergencyContactName', e.target.value)}
              placeholder="e.g., Rohan Nair (Spouse)"
              className={inputClass('emergencyContactName')}
            />
            {errors.emergencyContactName && (
              <p className="text-xs text-rose-600 mt-1">{errors.emergencyContactName}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Emergency contact phone *
            </label>
            <input
              type="tel"
              value={form.emergencyContactPhone}
              onChange={(e) => update('emergencyContactPhone', e.target.value)}
              placeholder="+1 555 987 6543"
              className={inputClass('emergencyContactPhone')}
            />
            {errors.emergencyContactPhone && (
              <p className="text-xs text-rose-600 mt-1">{errors.emergencyContactPhone}</p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-200">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0" />
          <span>Your health data stays private until you explicitly approve a doctor.</span>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          {existing ? 'Save Patient Profile' : 'Submit & Open Dashboard'}
        </button>
      </div>
    </form>
  );

  if (embedded) {
    return formBody;
  }

  return (
    <div className="min-h-screen bg-[#F4F7FA]">
      <header className="bg-[#0B172A] text-white">
        <div className="max-w-5xl mx-auto px-6 h-[68px] flex items-center justify-between gap-4">
          <BrandLogo variant="dark" />
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          )}
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-6 py-10">
        <div className="mb-8">
          <p className="text-sm font-medium text-[#0891B2] mb-1">Step 2 of 2 · Patient Portal</p>
          <h1 className="font-display text-3xl font-bold text-[#0B172A] tracking-tight">
            Patient Registration
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Complete your clinical profile so Care Connect AI can organize your vitals, emergency
            contacts, and optional AI guidance context.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">{formBody}</div>
      </main>
    </div>
  );
}
