import { ArrowRight, HeartPulse, ShieldCheck, Stethoscope, UserRound } from 'lucide-react';
import {
  DOCTOR_PORTAL_IMAGE,
  HERO_IMAGE,
  PATIENT_PORTAL_IMAGE,
} from '../lib/vitals';
import type { UserRole } from '../lib/types';
import { BrandLogo } from './BrandLogo';

interface LandingPageProps {
  onSelectRole: (role: UserRole) => void;
}

export function LandingPage({ onSelectRole }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B172A] flex flex-col">
      {/* Strict 3-zone top bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-[1280px] mx-auto px-6 h-[68px] flex items-center justify-between gap-8">
          <a href="#top" className="whitespace-nowrap shrink-0">
            <BrandLogo variant="light" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#portals" className="hover:text-[#0891B2] transition-colors whitespace-nowrap shrink-0">
              Portals
            </a>
            <a href="#capabilities" className="hover:text-[#0891B2] transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#assistant" className="hover:text-[#0891B2] transition-colors whitespace-nowrap shrink-0">
              AI Assistant
            </a>
            <a href="#privacy" className="hover:text-[#0891B2] transition-colors whitespace-nowrap shrink-0">
              Privacy
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onSelectRole('patient')}
            className="px-4 py-2 rounded-lg bg-[#0B172A] text-white text-sm font-medium hover:bg-[#11223D] transition-colors whitespace-nowrap shrink-0"
          >
            Get Started
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split */}
        <section className="max-w-[1280px] mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#0891B2] mb-3">
                Smart Healthcare Management System
              </p>
              <h1
                className="font-display font-bold text-[#0B172A] tracking-tight leading-[1.08] mb-5"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                Connected care for patients and physicians
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-[54ch] mb-8">
                Care Connect AI brings vital sign monitoring, family emergency contacts,
                consent-based doctor access, downloadable medical reports, and a Gemini-powered
                symptom assistant into one calm, organized workspace.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onSelectRole('patient')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] transition-colors whitespace-nowrap shrink-0"
                >
                  Continue as Patient
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectRole('doctor')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-[#0B172A] border border-slate-300 text-sm font-semibold hover:border-[#0B172A] transition-colors whitespace-nowrap shrink-0"
                >
                  Continue as Doctor
                </button>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                <span>Role-based access control</span>
                <span aria-hidden="true">·</span>
                <span>Patient-approved record sharing</span>
                <span aria-hidden="true">·</span>
                <span>Gemini AI symptom follow-ups</span>
              </div>
            </div>

            <div className="lg:col-span-6 relative rounded-2xl overflow-hidden bg-[#0B172A] min-h-[300px] lg:min-h-[420px]">
              <img
                src={HERO_IMAGE}
                alt="Modern Care Connect AI healthcare clinic interior with natural daylight and frosted teal glass partitions"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#07101F]/70 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-white">
                <p className="font-display text-lg font-semibold">
                  Care Connect AI Platform
                </p>
                <p className="text-sm text-slate-200/90 mt-0.5">
                  Daily vitals, physician collaboration, and guided health triage in one place.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Patient & Doctor Portal Selection */}
        <section id="portals" className="bg-white border-y border-slate-200/80 py-16 lg:py-20">
          <div className="max-w-[1280px] mx-auto px-6">
            <div className="max-w-2xl mb-10">
              <p className="text-sm font-medium text-[#0D9488] mb-2">Choose your portal</p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0B172A]">
                Separate workspaces designed around each role
              </h2>
              <p className="text-slate-600 mt-3 leading-relaxed">
                Select Patient or Doctor below to sign in or complete your role-specific
                registration. Private records are never shared without explicit patient permission.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
              {/* Patient Card */}
              <button
                type="button"
                onClick={() => onSelectRole('patient')}
                className="group text-left bg-[#F8FAFC] border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-[#0891B2] transition-colors"
              >
                <div className="aspect-[16/10] w-full bg-slate-200 overflow-hidden">
                  <img
                    src={PATIENT_PORTAL_IMAGE}
                    alt="Patient reviewing health readings comfortably on a tablet at home"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
                <div className="p-7 flex flex-col flex-1">
                  <div className="flex items-center gap-2.5 text-[#0891B2] mb-2">
                    <UserRound className="w-5 h-5" />
                    <span className="text-sm font-semibold">Patient Portal</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#0B172A] mb-2.5">
                    Track vitals, family contacts, and symptoms
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed mb-6">
                    Register your health profile, log blood pressure, heart rate, temperature,
                    SpO2, and blood sugar, manage family members, download reports, and chat with
                    the AI Health Assistant.
                  </p>
                  <span className="mt-auto inline-flex items-center gap-2 text-sm font-semibold text-[#0891B2] group-hover:translate-x-0.5 transition-transform">
                    Open Patient Login &amp; Registration
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </button>

              {/* Doctor Card */}
              <button
                type="button"
                onClick={() => onSelectRole('doctor')}
                className="group text-left bg-[#F8FAFC] border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-[#0B172A] transition-colors"
              >
                <div className="aspect-[16/10] w-full bg-slate-200 overflow-hidden">
                  <img
                    src={DOCTOR_PORTAL_IMAGE}
                    alt="Doctor holding a medical tablet in a bright hospital corridor"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
                <div className="p-7 flex flex-col flex-1">
                  <div className="flex items-center gap-2.5 text-[#0D9488] mb-2">
                    <Stethoscope className="w-5 h-5" />
                    <span className="text-sm font-semibold">Doctor Portal</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#0B172A] mb-2.5">
                    Manage consultations and authorized records
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed mb-6">
                    Publish your credentials and availability, accept patient requests, view
                    patient health history only with granted permission, issue advisories, and
                    add structured medical report notes.
                  </p>
                  <span className="mt-auto inline-flex items-center gap-2 text-sm font-semibold text-[#0B172A] group-hover:translate-x-0.5 transition-transform">
                    Open Doctor Login &amp; Registration
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* Capabilities (numbered editorial grid, no card clutter) */}
        <section id="capabilities" className="max-w-[1280px] mx-auto px-6 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-4">
              <p className="text-sm font-medium text-[#0891B2] mb-2">Platform capabilities</p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0B172A]">
                Structured tools for daily care decisions
              </h2>
              <p className="text-slate-600 mt-4 leading-relaxed">
                Every workflow is built around clear data entry, honest labeling of manual logs,
                and swift review when warning thresholds appear.
              </p>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-10">
              <div className="border-t border-slate-300 pt-5">
                <p className="font-mono text-xs text-[#0891B2] mb-2">01</p>
                <h3 className="font-display text-lg font-semibold text-[#0B172A] mb-2">
                  Five-metric vital monitoring
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Log blood pressure, heart rate, body temperature, blood oxygen (SpO2), and blood
                  sugar with trend charts and explicit manual-entry attribution.
                </p>
              </div>
              <div className="border-t border-slate-300 pt-5">
                <p className="font-mono text-xs text-[#0891B2] mb-2">02</p>
                <h3 className="font-display text-lg font-semibold text-[#0B172A] mb-2">
                  Family &amp; emergency readiness
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Maintain private family member records, verify emergency contact details, and
                  review guided step-by-step response checklists anytime.
                </p>
              </div>
              <div className="border-t border-slate-300 pt-5">
                <p className="font-mono text-xs text-[#0891B2] mb-2">03</p>
                <h3 className="font-display text-lg font-semibold text-[#0B172A] mb-2">
                  Consent-based clinical sharing
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Doctors can view readings, alerts, and reports strictly after a patient grants
                  access. Patients can revoke permission with a single click.
                </p>
              </div>
              <div className="border-t border-slate-300 pt-5">
                <p className="font-mono text-xs text-[#0891B2] mb-2">04</p>
                <h3 className="font-display text-lg font-semibold text-[#0B172A] mb-2">
                  Downloadable health reports
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Combine profile history, vital logs, and physician notes into a print-ready
                  PDF summary or export raw readings to CSV.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* AI Assistant & Privacy highlight band */}
        <section id="assistant" className="bg-[#0B172A] text-white py-16">
          <div className="max-w-[1280px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 text-cyan-300 text-sm font-medium mb-3">
                <HeartPulse className="w-4 h-4" />
                <span>AI Health Assistant</span>
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight mb-4">
                Thoughtful follow-up questions before offering guidance
              </h2>
              <p className="text-slate-300 leading-relaxed max-w-[60ch]">
                Powered by Gemini on the server side, the Care Connect AI assistant reads your
                symptoms in everyday language. Report a fever, headache, or stomach pain and it
                asks relevant follow-up questions specific to that concern before outlining
                possible reasons, safe next steps, and when to consult a doctor.
              </p>
            </div>
            <div
              id="privacy"
              className="lg:col-span-5 bg-white/5 border border-white/10 rounded-2xl p-6"
            >
              <div className="flex items-center gap-2.5 text-teal-300 mb-3">
                <ShieldCheck className="w-5 h-5" />
                <h3 className="font-display text-lg font-semibold text-white">
                  Built for health privacy
                </h3>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-300 leading-relaxed">
                <li>AI chat history and family contacts stay strictly private to your account.</li>
                <li>Doctor contact details are separated from public directory listings.</li>
                <li>API credentials remain exclusively on the backend server.</li>
                <li>Clear emergency notices never falsely claim an SMS or ambulance was sent.</li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="max-w-[1280px] mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-slate-500">
          <div className="flex items-center gap-3">
            <BrandLogo variant="light" />
            <span aria-hidden="true">·</span>
            <span>Smart Healthcare Management System</span>
          </div>
          <p className="text-xs text-slate-500">
            Informational health platform. In a medical emergency, contact local emergency services.
          </p>
        </div>
      </footer>
    </div>
  );
}
