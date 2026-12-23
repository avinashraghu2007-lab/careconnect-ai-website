import type { AlertSeverity, HealthReading } from './types';

export interface VitalEvaluation {
  hasWarning: boolean;
  severity: AlertSeverity;
  flags: string[];
}

export function evaluateReading(r: {
  systolic: number;
  diastolic: number;
  heartRate: number;
  temperatureF: number;
  spo2: number;
  bloodSugar: number;
}): VitalEvaluation {
  const flags: string[] = [];
  let severity: AlertSeverity = 'info';

  const elevate = (level: AlertSeverity) => {
    if (level === 'critical' || (level === 'warning' && severity === 'info')) {
      severity = level;
    }
  };

  if (r.systolic >= 180 || r.diastolic >= 120) {
    flags.push(`Very high blood pressure (${r.systolic}/${r.diastolic} mmHg)`);
    elevate('critical');
  } else if (r.systolic >= 140 || r.diastolic >= 90) {
    flags.push(`Elevated blood pressure (${r.systolic}/${r.diastolic} mmHg)`);
    elevate('warning');
  } else if (r.systolic < 90 || r.diastolic < 60) {
    flags.push(`Low blood pressure (${r.systolic}/${r.diastolic} mmHg)`);
    elevate('warning');
  }

  if (r.spo2 < 90) {
    flags.push(`Critically low blood oxygen SpO2 (${r.spo2}%)`);
    elevate('critical');
  } else if (r.spo2 < 94) {
    flags.push(`Low blood oxygen SpO2 (${r.spo2}%)`);
    elevate('warning');
  }

  if (r.temperatureF >= 103) {
    flags.push(`High fever (${r.temperatureF.toFixed(1)} °F)`);
    elevate('critical');
  } else if (r.temperatureF >= 100.4) {
    flags.push(`Elevated temperature / fever (${r.temperatureF.toFixed(1)} °F)`);
    elevate('warning');
  } else if (r.temperatureF < 95) {
    flags.push(`Low body temperature (${r.temperatureF.toFixed(1)} °F)`);
    elevate('warning');
  }

  if (r.heartRate > 120 || r.heartRate < 45) {
    flags.push(`Unusual heart rate (${r.heartRate} bpm)`);
    elevate('critical');
  } else if (r.heartRate > 100 || r.heartRate < 55) {
    flags.push(`Outside typical resting heart rate (${r.heartRate} bpm)`);
    elevate('warning');
  }

  if (r.bloodSugar >= 250 || r.bloodSugar < 60) {
    flags.push(`Critical blood sugar reading (${r.bloodSugar} mg/dL)`);
    elevate('critical');
  } else if (r.bloodSugar >= 180 || r.bloodSugar < 70) {
    flags.push(`Out-of-range blood sugar (${r.bloodSugar} mg/dL)`);
    elevate('warning');
  }

  return {
    hasWarning: flags.length > 0,
    severity,
    flags,
  };
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function exportReadingsCsv(readings: HealthReading[], patientName: string): void {
  const header = [
    'Recorded At',
    'Source',
    'Systolic (mmHg)',
    'Diastolic (mmHg)',
    'Heart Rate (bpm)',
    'Temperature (F)',
    'SpO2 (%)',
    'Blood Sugar (mg/dL)',
    'Flagged',
    'Notes',
  ];

  const escapeCell = (val: string | number | boolean) => {
    const str = String(val ?? '');
    const safe = str.replace(/"/g, '""');
    return `"${safe}"`;
  };

  const rows = readings.map((r) =>
    [
      r.recordedAt,
      'Manually Entered',
      r.systolic,
      r.diastolic,
      r.heartRate,
      r.temperatureF,
      r.spo2,
      r.bloodSugar,
      r.hasWarning ? 'Check' : 'Within range',
      r.notes,
    ]
      .map(escapeCell)
      .join(',')
  );

  const csv = [header.map(escapeCell).join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = patientName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'patient';
  link.href = url;
  link.download = `care-connect-readings-${slug}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function calculateAgeFromDob(dob: string): number | null {
  if (!dob) return null;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - parsed.getFullYear();
  const m = now.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

export const HERO_IMAGE = '/src/assets/images/hero_healthcare_clinic_1797947454042.jpg';
export const PATIENT_PORTAL_IMAGE = '/src/assets/images/portal_patient_care_1797947452367.jpg';
export const DOCTOR_PORTAL_IMAGE = '/src/assets/images/portal_doctor_care_1797947454069.jpg';
export const DOCTOR_AVATAR_IMAGE = '/src/assets/images/avatar_doctor_profile_1797947452995.jpg';
