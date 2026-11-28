import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  ChevronLeft,
  ChevronRight,
  Database,
  ShieldCheck,
  Sliders,
  Thermometer,
  Vibrate,
} from 'lucide-react';
import {
  type BatterySettings,
  DEFAULT_SETTINGS,
  HAPTIC_PATTERNS,
  type HapticPatternId,
  THRESHOLD_PRESETS,
  detectPreset,
  validateSettings,
} from '../logic/batteryCareEngine';

type SettingsSection =
  | 'overview'
  | 'thresholds'
  | 'alerts'
  | 'thermal'
  | 'history';

interface SettingsViewProps {
  settings: BatterySettings;
  notificationPermission: NotificationPermission | 'unsupported';
  onUpdateSettings: (next: BatterySettings) => void;
  onTestHaptic: (patternId: HapticPatternId) => void;
  onRequestNotifications: () => void;
  onOpenCompatibility: () => void;
}

export function SettingsView({
  settings,
  notificationPermission,
  onUpdateSettings,
  onTestHaptic,
  onRequestNotifications,
  onOpenCompatibility,
}: SettingsViewProps) {
  const [section, setSection] = useState<SettingsSection>('overview');
  const [draft, setDraft] = useState<BatterySettings>(settings);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const validation = validateSettings(draft);
  const activePreset = detectPreset(draft);

  const commitDraft = (next: BatterySettings, notice?: string) => {
    setDraft(next);
    const check = validateSettings(next);
    if (check.valid) {
      onUpdateSettings(next);
      if (notice) {
        setSavedNotice(notice);
        setTimeout(() => setSavedNotice(null), 2200);
      }
    }
  };

  const applyPreset = (
    presetKey: keyof typeof THRESHOLD_PRESETS,
  ) => {
    const preset = THRESHOLD_PRESETS[presetKey];
    commitDraft(
      {
        ...draft,
        reminderThreshold: preset.reminder,
        criticalThreshold: preset.critical,
        targetThreshold: preset.target,
      },
      `Applied ${preset.label} preset`,
    );
  };

  const sectionMeta: Record<Exclude<SettingsSection, 'overview'>, string> = {
    thresholds: 'Thresholds & Presets',
    alerts: 'Alerts, Vibration & Quiet Hours',
    thermal: 'Temperature Warning',
    history: 'Charging History & Storage',
  };

  return (
    <div className="space-y-6">
      {/* Header with parent breadcrumb on nested pages */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#10141D] p-5">
        <div>
          {section === 'overview' ? (
            <>
              <h1 className="text-lg font-semibold text-slate-100">Settings</h1>
              <p className="mt-1 text-sm text-slate-400">
                Configure charging thresholds, notification behavior, and thermal guardrails. Changes apply immediately without restarting.
              </p>
            </>
          ) : (
            <div>
              <button
                type="button"
                onClick={() => setSection('overview')}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-cyan-400 hover:underline"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Back to Settings
              </button>
              <h1 className="mt-1 text-lg font-semibold text-slate-100">
                Settings / {sectionMeta[section]}
              </h1>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          {savedNotice ? (
            <span className="text-xs font-medium text-emerald-400">
              {savedNotice}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => commitDraft(DEFAULT_SETTINGS, 'Restored default preferences')}
            className="min-h-[38px] rounded-lg border border-slate-700 bg-[#0B0E16] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-slate-100"
          >
            Reset Defaults
          </button>
        </div>
      </div>

      {/* Live Validation Banner */}
      {!validation.valid ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
          <div>
            <div className="font-semibold">Invalid configuration — not applied</div>
            <ul className="mt-1 list-disc pl-4 text-xs text-rose-200/90">
              {validation.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {/* Overview Nested Navigation */}
      {section === 'overview' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setSection('thresholds')}
            className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#10141D] p-5 text-left transition-colors hover:border-slate-700 hover:bg-[#141925]"
          >
            <div className="flex items-start gap-3.5">
              <Sliders className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-slate-100">
                  Thresholds &amp; Presets
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  Remind below {settings.reminderThreshold}% ·{' '}
                  {settings.criticalEnabled ? `Critical ${settings.criticalThreshold}% · ` : 'Critical off · '}
                  Target {settings.targetThreshold}%
                </div>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setSection('alerts')}
            className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#10141D] p-5 text-left transition-colors hover:border-slate-700 hover:bg-[#141925]"
          >
            <div className="flex items-start gap-3.5">
              <Vibrate className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-slate-100">
                  Alerts, Vibration &amp; Quiet Hours
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  {settings.vibrationEnabled
                    ? `Haptic: ${HAPTIC_PATTERNS[settings.hapticPattern].label}`
                    : 'Vibration disabled'}{' '}
                  · {settings.quietHoursEnabled ? `Quiet ${settings.quietHoursStart}–${settings.quietHoursEnd}` : 'Quiet hours off'}
                </div>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setSection('thermal')}
            className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#10141D] p-5 text-left transition-colors hover:border-slate-700 hover:bg-[#141925]"
          >
            <div className="flex items-start gap-3.5">
              <Thermometer className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-slate-100">
                  Temperature Warning
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  {settings.temperatureWarningEnabled
                    ? `Warn at ${settings.temperatureThresholdC}°C while charging`
                    : 'Temperature warning disabled'}
                </div>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setSection('history')}
            className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#10141D] p-5 text-left transition-colors hover:border-slate-700 hover:bg-[#141925]"
          >
            <div className="flex items-start gap-3.5">
              <Database className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-slate-100">
                  Charging History &amp; Storage
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  {settings.historyEnabled
                    ? 'Saving local session summaries only'
                    : 'Session logging disabled'}
                </div>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
          </button>

          {/* Direct links to Permission & Xiaomi Reliability */}
          <button
            type="button"
            onClick={onOpenCompatibility}
            className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#10141D] p-5 text-left transition-colors hover:border-slate-700 hover:bg-[#141925] md:col-span-2"
          >
            <div className="flex items-start gap-3.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-slate-300" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-slate-100">
                  Permissions, Battery Optimization &amp; Xiaomi HyperOS / MIUI Guidance
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  Notification status: {notificationPermission} · Open interactive reliability checklist and background setup guide
                </div>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Nested Section: Thresholds & Presets */}
      {section === 'thresholds' ? (
        <div className="space-y-6 rounded-xl border border-slate-800 bg-[#10141D] p-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-200">Quick Presets</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(Object.keys(THRESHOLD_PRESETS) as Array<keyof typeof THRESHOLD_PRESETS>).map(
                (key) => {
                  const preset = THRESHOLD_PRESETS[key];
                  const selected = activePreset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => applyPreset(key)}
                      className={`rounded-lg border p-3.5 text-left transition-colors duration-75 ${
                        selected
                          ? 'border-cyan-500/60 bg-cyan-500/10'
                          : 'border-slate-800 bg-[#0B0E16] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-100">
                          {preset.label}
                        </span>
                        <span className="font-mono-tabular text-xs text-cyan-300">
                          {preset.reminder}% / {preset.target}%
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {preset.description}
                      </p>
                    </button>
                  );
                },
              )}
            </div>
          </div>

          <div className="space-y-5 border-t border-slate-800 pt-5">
            {/* Target threshold */}
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="target-threshold" className="text-sm font-medium text-slate-200">
                  Charging Target Percentage
                </label>
                <span className="font-mono-tabular text-sm font-semibold text-emerald-400">
                  {draft.targetThreshold}%
                </span>
              </div>
              <input
                id="target-threshold"
                type="range"
                min={1}
                max={100}
                value={draft.targetThreshold}
                onChange={(e) =>
                  commitDraft({ ...draft, targetThreshold: Number(e.target.value) })
                }
                className="mt-2 w-full cursor-pointer"
              />
              <p className="mt-1 text-xs text-slate-400">
                Notify and vibrate once per charging session when battery reaches this level.
              </p>
            </div>

            {/* Charge reminder threshold */}
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="reminder-threshold" className="text-sm font-medium text-slate-200">
                  Charge Reminder Threshold
                </label>
                <span className="font-mono-tabular text-sm font-semibold text-amber-400">
                  {draft.reminderThreshold}%
                </span>
              </div>
              <input
                id="reminder-threshold"
                type="range"
                min={1}
                max={100}
                value={draft.reminderThreshold}
                onChange={(e) =>
                  commitDraft({ ...draft, reminderThreshold: Number(e.target.value) })
                }
                className="mt-2 w-full cursor-pointer"
              />
              <p className="mt-1 text-xs text-slate-400">
                Remind once per discharge cycle when battery falls below this level while not charging.
              </p>
            </div>

            {/* Critical-low reminder */}
            <div className="border-t border-slate-800/80 pt-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <label htmlFor="critical-toggle" className="text-sm font-medium text-slate-200">
                    Optional Critical-Low Reminder
                  </label>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Separate alert when battery reaches or drops below your preferred minimum level.
                  </p>
                </div>
                <input
                  id="critical-toggle"
                  type="checkbox"
                  checked={draft.criticalEnabled}
                  onChange={(e) =>
                    commitDraft({ ...draft, criticalEnabled: e.target.checked })
                  }
                  className="h-5 w-5 cursor-pointer accent-cyan-500"
                />
              </div>

              {draft.criticalEnabled ? (
                <div className="mt-4">
                  <div className="flex items-center justify-between">
                    <label htmlFor="critical-threshold" className="text-xs font-medium text-slate-300">
                      Critical-Low Threshold
                    </label>
                    <span className="font-mono-tabular text-sm font-semibold text-rose-400">
                      {draft.criticalThreshold}%
                    </span>
                  </div>
                  <input
                    id="critical-threshold"
                    type="range"
                    min={1}
                    max={100}
                    value={draft.criticalThreshold}
                    onChange={(e) =>
                      commitDraft({ ...draft, criticalThreshold: Number(e.target.value) })
                    }
                    className="mt-2 w-full cursor-pointer"
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Nested Section: Alerts, Vibration & Quiet Hours */}
      {section === 'alerts' ? (
        <div className="space-y-6 rounded-xl border border-slate-800 bg-[#10141D] p-5">
          {/* Notification permission */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="flex items-start gap-3">
              <Bell className="mt-0.5 h-5 w-5 text-slate-400" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-slate-100">
                  System Notification Permission
                </div>
                <div className="mt-0.5 text-xs text-slate-400">
                  Current status: <strong className="text-slate-200">{notificationPermission}</strong>. In-app notification shade always works even if browser notifications are denied.
                </div>
              </div>
            </div>
            {notificationPermission === 'default' ? (
              <button
                type="button"
                onClick={onRequestNotifications}
                className="min-h-[40px] rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
              >
                Enable Notifications
              </button>
            ) : null}
          </div>

          {/* Vibration toggle + pattern */}
          <div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <label htmlFor="vibration-toggle" className="text-sm font-medium text-slate-200">
                  Vibrate at Charging Target
                </label>
                <p className="mt-0.5 text-xs text-slate-400">
                  Trigger a short, distinct vibration pattern once when reaching {draft.targetThreshold}%.
                </p>
              </div>
              <input
                id="vibration-toggle"
                type="checkbox"
                checked={draft.vibrationEnabled}
                onChange={(e) =>
                  commitDraft({ ...draft, vibrationEnabled: e.target.checked })
                }
                className="h-5 w-5 cursor-pointer accent-cyan-500"
              />
            </div>

            {draft.vibrationEnabled ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-300">
                    Vibration Pattern
                  </span>
                  <button
                    type="button"
                    onClick={() => onTestHaptic(draft.hapticPattern)}
                    className="min-h-[34px] rounded-md border border-slate-700 bg-[#0B0E16] px-3 py-1 text-xs font-medium text-cyan-300 hover:border-cyan-500/50"
                  >
                    Test Vibration
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {(Object.keys(HAPTIC_PATTERNS) as HapticPatternId[]).map((patternId) => {
                    const pat = HAPTIC_PATTERNS[patternId];
                    const selected = draft.hapticPattern === patternId;
                    return (
                      <button
                        key={patternId}
                        type="button"
                        onClick={() =>
                          commitDraft({ ...draft, hapticPattern: patternId })
                        }
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          selected
                            ? 'border-cyan-500/60 bg-cyan-500/10'
                            : 'border-slate-800 bg-[#0B0E16] hover:border-slate-700'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-100">
                          {pat.label}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {pat.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          {/* Quiet Hours */}
          <div className="border-t border-slate-800 pt-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <label htmlFor="quiet-toggle" className="text-sm font-medium text-slate-200">
                  Quiet Hours (Overnight Mode)
                </label>
                <p className="mt-0.5 text-xs text-slate-400">
                  Post target notifications silently without vibration during sleep hours.
                </p>
              </div>
              <input
                id="quiet-toggle"
                type="checkbox"
                checked={draft.quietHoursEnabled}
                onChange={(e) =>
                  commitDraft({ ...draft, quietHoursEnabled: e.target.checked })
                }
                className="h-5 w-5 cursor-pointer accent-cyan-500"
              />
            </div>

            {draft.quietHoursEnabled ? (
              <div className="mt-4 grid grid-cols-2 gap-4 sm:max-w-sm">
                <div>
                  <label htmlFor="quiet-start" className="block text-xs text-slate-400">
                    Start Time
                  </label>
                  <input
                    id="quiet-start"
                    type="time"
                    value={draft.quietHoursStart}
                    onChange={(e) =>
                      commitDraft({ ...draft, quietHoursStart: e.target.value })
                    }
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-700 bg-[#0B0E16] px-3 font-mono-tabular text-xs text-slate-200"
                  />
                </div>
                <div>
                  <label htmlFor="quiet-end" className="block text-xs text-slate-400">
                    End Time
                  </label>
                  <input
                    id="quiet-end"
                    type="time"
                    value={draft.quietHoursEnd}
                    onChange={(e) =>
                      commitDraft({ ...draft, quietHoursEnd: e.target.value })
                    }
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-700 bg-[#0B0E16] px-3 font-mono-tabular text-xs text-slate-200"
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Nested Section: Temperature Warning */}
      {section === 'thermal' ? (
        <div className="space-y-5 rounded-xl border border-slate-800 bg-[#10141D] p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <label htmlFor="temp-toggle" className="text-sm font-medium text-slate-200">
                Charging Temperature Warning
              </label>
              <p className="mt-0.5 text-xs text-slate-400">
                Alert once per thermal spike while charging. Re-arms only after temperature cools by 3°C below threshold or on a new session.
              </p>
            </div>
            <input
              id="temp-toggle"
              type="checkbox"
              checked={draft.temperatureWarningEnabled}
              onChange={(e) =>
                commitDraft({ ...draft, temperatureWarningEnabled: e.target.checked })
              }
              className="h-5 w-5 cursor-pointer accent-cyan-500"
            />
          </div>

          {draft.temperatureWarningEnabled ? (
            <div className="border-t border-slate-800 pt-4">
              <div className="flex items-center justify-between">
                <label htmlFor="temp-threshold" className="text-sm font-medium text-slate-200">
                  Warning Threshold
                </label>
                <span className="font-mono-tabular text-sm font-semibold text-amber-400">
                  {draft.temperatureThresholdC}°C
                </span>
              </div>
              <input
                id="temp-threshold"
                type="range"
                min={30}
                max={55}
                value={draft.temperatureThresholdC}
                onChange={(e) =>
                  commitDraft({ ...draft, temperatureThresholdC: Number(e.target.value) })
                }
                className="mt-2 w-full cursor-pointer"
              />
              <p className="mt-2 text-xs text-slate-400">
                This is a user-selected reminder threshold, not a hardware safety cutoff or engineering guarantee. Detection speed depends on system battery broadcast cadence.
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Nested Section: Charging History */}
      {section === 'history' ? (
        <div className="space-y-4 rounded-xl border border-slate-800 bg-[#10141D] p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <label htmlFor="history-toggle" className="text-sm font-medium text-slate-200">
                Record Local Charging History
              </label>
              <p className="mt-0.5 text-xs text-slate-400">
                Store concise session summaries (start/end time, %, target reached, max temp) locally on-device when charging ends.
              </p>
            </div>
            <input
              id="history-toggle"
              type="checkbox"
              checked={draft.historyEnabled}
              onChange={(e) =>
                commitDraft(
                  { ...draft, historyEnabled: e.target.checked },
                  e.target.checked ? 'History logging enabled' : 'History logging paused',
                )
              }
              className="h-5 w-5 cursor-pointer accent-cyan-500"
            />
          </div>
          <p className="border-t border-slate-800 pt-4 text-xs leading-relaxed text-slate-400">
            Zero cloud sync, zero analytics uploads, and no per-percent database writes. Only completed session summaries are saved.
          </p>
        </div>
      ) : null}
    </div>
  );
}
