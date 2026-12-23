import { type FormEvent, useState } from 'react';
import { Loader2, LogOut, ShieldCheck } from 'lucide-react';
import type { DoctorProfileInput } from '../lib/firestoreApi';
import type { DoctorPrivate, DoctorPublic, GenderOption } from '../lib/types';
import { BrandLogo } from './BrandLogo';

interface DoctorRegistrationProps {
  defaultName: string;
  defaultEmail: string;
  defaultPhone?: string;
  existingPublic?: DoctorPublic | null;
  existingPrivate?: DoctorPrivate | null;
  saving: boolean;
  onSubmit: (input: DoctorProfileInput) => Promise<void>;
  onLogout?: () => void;
  embedded?: boolean;
}

const GENDERS: GenderOption[] = ['Male', 'Female', 'Other', 'Prefer not to say'];

const SPECIALIZATIONS = [
  'General Medicine',
  'Cardiology',
  'Internal Medicine',
  'Pediatrics',
  'Neurology',
  'Endocrinology',
  'Pulmonology',
  'Dermatology',
  'Orthopedics',
  'Gastroenterology',
  'Psychiatry',
  'Gynecology & Obstetrics',
];

export function DoctorRegistration({
  defaultName,
  defaultEmail,
  defaultPhone = '',
  existingPublic,
  existingPrivate,
  saving,
  onSubmit,
  onLogout,
  embedded = false,
}: DoctorRegistrationProps) {
  const [form, setForm] = useState<DoctorProfileInput>({
    fullName: existingPublic?.fullName || defaultName,
    phone: existingPrivate?.phone || defaultPhone,
    email: existingPrivate?.email || defaultEmail,
    gender: existingPublic?.gender || 'Prefer not to say',
    qualification: existingPublic?.qualification || '',
    university: existingPublic?.university || '',
    specialization: existingPublic?.specialization || 'General Medicine',
    hospital: existingPublic?.hospital || '',
    yearsExperience: existingPublic?.yearsExperience ?? 1,
    address: existingPrivate?.address || '',
    availability: existingPublic?.availability || 'Mon–Fri, 9:00 AM – 5:00 PM',
    acceptingPatients: existingPublic?.acceptingPatients ?? true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const update = <K extends keyof DoctorProfileInput>(key: K, value: DoctorProfileInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!form.fullName.trim()) next.fullName = 'Full name is required.';
    if (!form.phone.trim() || form.phone.trim().length < 7) {
      next.phone = 'Enter a valid phone number.';
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (!form.qualification.trim()) next.qualification = 'Medical qualification is required.';
    if (!form.university.trim()) next.university = 'College or university name is required.';
    if (!form.specialization.trim()) next.specialization = 'Specialization is required.';
    if (!form.hospital.trim()) next.hospital = 'Hospital or clinic name is required.';
    if (!Number.isFinite(Number(form.yearsExperience)) || form.yearsExperience < 0 || form.yearsExperience > 80) {
      next.yearsExperience = 'Enter years of experience (0–80).';
    }
    if (!form.address.trim()) next.address = 'Clinic or practice address is required.';
    if (!form.availability.trim()) next.availability = 'Availability schedule is required.';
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
          Identity &amp; private contact
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Full name *
            </label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => update('fullName', e.target.value)}
              placeholder="e.g., Dr. Arjun Sharma"
              className={inputClass('fullName')}
            />
            {errors.fullName && <p className="text-xs text-rose-600 mt-1">{errors.fullName}</p>}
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
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Phone number * <span className="text-slate-400 font-normal">(kept private)</span>
            </label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => update('phone', e.target.value)}
              placeholder="+1 555 410 8890"
              className={inputClass('phone')}
            />
            {errors.phone && <p className="text-xs text-rose-600 mt-1">{errors.phone}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Email * <span className="text-slate-400 font-normal">(kept private)</span>
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              placeholder="doctor@hospital.org"
              className={inputClass('email')}
            />
            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email}</p>}
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Address * <span className="text-slate-400 font-normal">(kept private)</span>
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => update('address', e.target.value)}
              placeholder="Clinic street address, city, state"
              className={inputClass('address')}
            />
            {errors.address && <p className="text-xs text-rose-600 mt-1">{errors.address}</p>}
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-display text-base font-semibold text-[#0B172A] mb-4 pb-2 border-b border-slate-200">
          Medical credentials &amp; practice
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Medical qualification *
            </label>
            <input
              type="text"
              value={form.qualification}
              onChange={(e) => update('qualification', e.target.value)}
              placeholder="e.g., MBBS, MD (Internal Medicine)"
              className={inputClass('qualification')}
            />
            {errors.qualification && (
              <p className="text-xs text-rose-600 mt-1">{errors.qualification}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              College / University name *
            </label>
            <input
              type="text"
              value={form.university}
              onChange={(e) => update('university', e.target.value)}
              placeholder="e.g., All India Institute of Medical Sciences"
              className={inputClass('university')}
            />
            {errors.university && (
              <p className="text-xs text-rose-600 mt-1">{errors.university}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Specialization *
            </label>
            <select
              value={form.specialization}
              onChange={(e) => update('specialization', e.target.value)}
              className={inputClass('specialization')}
            >
              {SPECIALIZATIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Years of experience *
            </label>
            <input
              type="number"
              min={0}
              max={80}
              value={form.yearsExperience}
              onChange={(e) => update('yearsExperience', Number(e.target.value))}
              className={`${inputClass('yearsExperience')} tabular-nums`}
            />
            {errors.yearsExperience && (
              <p className="text-xs text-rose-600 mt-1">{errors.yearsExperience}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Hospital / Clinic name *
            </label>
            <input
              type="text"
              value={form.hospital}
              onChange={(e) => update('hospital', e.target.value)}
              placeholder="e.g., City Care Medical Center"
              className={inputClass('hospital')}
            />
            {errors.hospital && <p className="text-xs text-rose-600 mt-1">{errors.hospital}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Availability *
            </label>
            <input
              type="text"
              value={form.availability}
              onChange={(e) => update('availability', e.target.value)}
              placeholder="e.g., Mon–Fri, 9:00 AM – 5:00 PM"
              className={inputClass('availability')}
            />
            {errors.availability && (
              <p className="text-xs text-rose-600 mt-1">{errors.availability}</p>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-slate-700 select-none">
              <input
                type="checkbox"
                checked={form.acceptingPatients}
                onChange={(e) => update('acceptingPatients', e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#0891B2] focus:ring-[#0891B2]"
              />
              <span>List my practice in the Care Connect AI doctor directory for new patients</span>
            </label>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-200">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0" />
          <span>Phone, email, and address are isolated in your private doctor profile.</span>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-[#0B172A] text-white text-sm font-semibold hover:bg-[#11223D] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          {existingPublic ? 'Save Doctor Profile' : 'Submit & Open Dashboard'}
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
          <p className="text-sm font-medium text-[#0D9488] mb-1">Step 2 of 2 · Doctor Portal</p>
          <h1 className="font-display text-3xl font-bold text-[#0B172A] tracking-tight">
            Doctor Registration
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Provide your credentials and clinic availability. Only non-private practice details are
            shown in the patient directory.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">{formBody}</div>
      </main>
    </div>
  );
}
