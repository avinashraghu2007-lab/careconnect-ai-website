import { type FormEvent, useState } from 'react';
import { Lock, Pencil, Phone, Plus, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import type { FamilyMember, UserRole } from '../lib/types';

interface FamilyMembersPageProps {
  role: UserRole;
  members: FamilyMember[];
  onAdd: (input: Omit<FamilyMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdate: (
    id: string,
    input: Omit<FamilyMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const EMPTY_FORM = {
  name: '',
  age: 35,
  relationship: '',
  phone: '',
  emergencyContact: '',
  isPrimaryEmergency: false,
  notes: '',
};

export function FamilyMembersPage({
  role,
  members,
  onAdd,
  onUpdate,
  onDelete,
}: FamilyMembersPageProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (role === 'doctor') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B172A]">Family Members</h2>
          <p className="text-sm text-slate-600 mt-1">
            Privacy policy notice regarding patient family contact directories.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-2xl">
          <Lock className="w-8 h-8 text-[#0891B2] mb-3" />
          <h3 className="font-display text-lg font-bold text-[#0B172A] mb-2">
            Strictly Patient-Private Records
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Detailed family member lists are restricted exclusively to the patient&apos;s own
            account. For urgent care coordination, authorized patient charts display only the
            single emergency contact name and phone number provided during patient registration.
          </p>
        </div>
      </div>
    );
  }

  const openNew = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setShowForm(true);
  };

  const openEdit = (m: FamilyMember) => {
    setEditingId(m.id);
    setForm({
      name: m.name,
      age: m.age,
      relationship: m.relationship,
      phone: m.phone,
      emergencyContact: m.emergencyContact,
      isPrimaryEmergency: m.isPrimaryEmergency,
      notes: m.notes,
    });
    setError(null);
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.relationship.trim() || !form.phone.trim()) {
      setError('Name, relationship, and phone number are required.');
      return;
    }
    if (!Number.isFinite(Number(form.age)) || form.age < 0 || form.age > 130) {
      setError('Enter a valid age between 0 and 130.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (editingId) {
        await onUpdate(editingId, form);
      } else {
        await onAdd(form);
      }
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B172A]">Family Members</h2>
          <p className="text-sm text-slate-600 mt-1">
            Add and manage trusted family members and emergency contact details privately.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Family Member
        </button>
      </div>

      {showForm && (
        <section className="bg-white border border-cyan-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-lg font-bold text-[#0B172A]">
              {editingId ? 'Edit Family Member' : 'New Family Member'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                {error}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Name *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Meera Nair"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Age *</label>
                <input
                  type="number"
                  min={0}
                  max={130}
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: Number(e.target.value) })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Relationship *
                </label>
                <input
                  type="text"
                  value={form.relationship}
                  onChange={(e) => setForm({ ...form, relationship: e.target.value })}
                  placeholder="e.g., Mother, Spouse, Sibling"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+1 555 210 9090"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Emergency Contact Details
                </label>
                <input
                  type="text"
                  value={form.emergencyContact}
                  onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                  placeholder="Alternate phone, workplace, or availability hours"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="e.g., Lives nearby, spare key available"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPrimaryEmergency}
                onChange={(e) => setForm({ ...form, isPrimaryEmergency: e.target.checked })}
                className="w-4 h-4 rounded border-slate-300 text-[#0891B2]"
              />
              <span>Mark as primary family emergency contact</span>
            </label>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#0B172A] text-white text-sm font-semibold hover:bg-[#11223D] disabled:opacity-60"
              >
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Save Member'}
              </button>
            </div>
          </form>
        </section>
      )}

      {members.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <Users className="w-9 h-9 text-slate-300 mx-auto mb-3" />
          <h3 className="font-display text-lg font-semibold text-[#0B172A]">
            No family members added yet
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5">
            Keep trusted contacts organized here so you can reach them quickly during an emergency
            check.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="px-4 py-2 rounded-lg bg-[#0891B2] text-white text-sm font-semibold hover:bg-[#0E7490]"
          >
            Add First Family Member
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {members.map((m) => (
            <div
              key={m.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0B172A]">{m.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {m.relationship} · {m.age} yrs
                    </p>
                  </div>
                  {m.isPrimaryEmergency && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0D9488]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Primary
                    </span>
                  )}
                </div>
                <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-2 font-mono tabular-nums text-[#0B172A]">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    {m.phone}
                  </p>
                  {m.emergencyContact && <p>Backup: {m.emergencyContact}</p>}
                  {m.notes && <p className="text-slate-500">{m.notes}</p>}
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => openEdit(m)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void onDelete(m.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
