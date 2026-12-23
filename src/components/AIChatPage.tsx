import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  Bot,
  Send,
  ShieldAlert,
  Trash2,
  UserRound,
} from 'lucide-react';
import type { ChatMessage, HealthReading, NavSection, PatientProfile } from '../lib/types';

interface AIChatPageProps {
  messages: ChatMessage[];
  profile: PatientProfile | null;
  latestReading: HealthReading | null;
  shareVitalsWithAI: boolean;
  onSendMessage: (
    text: string,
    includeContext: boolean
  ) => Promise<{ error?: string }>;
  onClearChat: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

const SUGGESTED_QUESTIONS = [
  'I have a fever',
  'I have a persistent headache since morning',
  'I have stomach pain after eating',
  'I have a dry cough and sore throat',
  'I feel dizzy when standing up',
  'My blood pressure reading was higher than usual today',
];

export function AIChatPage({
  messages,
  profile,
  latestReading,
  shareVitalsWithAI,
  onSendMessage,
  onClearChat,
  onNavigate,
}: AIChatPageProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [includeContext, setIncludeContext] = useState(shareVitalsWithAI);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIncludeContext(shareVitalsWithAI);
  }, [shareVitalsWithAI]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const submitText = async (raw: string) => {
    const clean = raw.trim();
    if (!clean || sending) return;
    setError(null);
    setInput('');
    setSending(true);
    try {
      const res = await onSendMessage(clean, includeContext);
      if (res.error) {
        setError(res.error);
      }
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitText(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitText(input);
    }
  };

  const hasEmergencyFlag = messages.some((m) => m.emergencyFlag);

  return (
    <div className="flex flex-col h-[calc(100vh-128px)] min-h-[540px] max-h-[820px] bg-white border border-slate-200 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F8FAFC]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#0B172A] text-cyan-400 flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#0B172A]">
              Care Connect AI Health Assistant
            </h2>
            <p className="text-xs text-slate-500">
              Symptom-specific follow-up questions · Informational guidance, not a diagnosis
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {profile && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeContext}
                onChange={(e) => setIncludeContext(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 text-[#0891B2]"
              />
              <span>Share latest vitals</span>
            </label>
          )}
          {messages.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Chat
            </button>
          )}
          {confirmClear && (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  await onClearChat();
                  setConfirmClear(false);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700"
              >
                Confirm Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-700"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Emergency Warning Strip */}
      {hasEmergencyFlag && (
        <div className="px-5 py-3 bg-rose-50 border-b border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-rose-900 font-medium">
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              Emergency warning signs were mentioned. Call local emergency services immediately if
              you are experiencing severe symptoms.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('emergency')}
            className="text-xs font-semibold text-rose-700 underline whitespace-nowrap self-start sm:self-auto"
          >
            Open Emergency Help
          </button>
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
        {messages.length === 0 ? (
          <div className="max-w-2xl mx-auto py-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-cyan-50 text-[#0891B2] flex items-center justify-center mx-auto mb-4">
              <Bot className="w-6 h-6" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#0B172A] mb-2">
              Describe what you are experiencing
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed max-w-lg mx-auto mb-6">
              Tell me about your symptoms in plain language. I will ask relevant follow-up
              questions tailored to your concern before outlining possible reasons and safe next
              steps.
            </p>
            {includeContext && profile && latestReading && (
              <p className="text-xs text-slate-500 mb-6">
                Context enabled: Age {profile.age}, BP {latestReading.systolic}/{latestReading.diastolic} mmHg, HR {latestReading.heartRate} bpm, Temp {latestReading.temperatureF.toFixed(1)} °F, SpO2 {latestReading.spo2}%.
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void submitText(q)}
                  className="px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:border-[#0891B2] hover:bg-cyan-50/40 text-sm text-[#0B172A] transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-8 h-8 rounded-lg bg-[#0B172A] text-cyan-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-[#0891B2] text-white rounded-tr-sm'
                      : msg.emergencyFlag
                        ? 'bg-rose-50 border border-rose-200 text-slate-900 rounded-tl-sm'
                        : 'bg-[#F4F7FA] border border-slate-200 text-[#0B172A] rounded-tl-sm'
                  }`}
                >
                  {isUser ? (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <div className="space-y-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_strong]:font-semibold [&_p]:leading-relaxed [&_h3]:font-display [&_h3]:font-bold [&_h3]:mt-2">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  )}
                </div>
                {isUser && (
                  <div className="w-8 h-8 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                    <UserRound className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#0B172A] text-cyan-400 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-[#F4F7FA] border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-cyan-600 animate-bounce" />
              <span
                className="w-2 h-2 rounded-full bg-cyan-600 animate-bounce"
                style={{ animationDelay: '120ms' }}
              />
              <span
                className="w-2 h-2 rounded-full bg-cyan-600 animate-bounce"
                style={{ animationDelay: '240ms' }}
              />
              <span className="text-xs text-slate-500 ml-2">Thinking...</span>
            </div>
          </div>
        )}

        {error && (
          <div className="max-w-xl mx-auto p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-t border-slate-200 bg-white"
      >
        <div className="flex items-end gap-2.5">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={sending}
            placeholder="Describe your symptoms or answer the follow-up questions..."
            className="flex-1 resize-none px-4 py-3 rounded-xl border border-slate-300 text-sm text-[#0B172A] focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-[#0891B2] max-h-32"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0B172A] text-white text-sm font-semibold hover:bg-[#11223D] disabled:opacity-50 transition-colors shrink-0 min-h-[46px]"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
        <p className="text-[11px] text-slate-500 mt-2">
          Care Connect AI provides informational guidance only and does not replace a licensed
          physician. For severe or life-threatening symptoms, seek immediate emergency care.
        </p>
      </form>
    </div>
  );
}
