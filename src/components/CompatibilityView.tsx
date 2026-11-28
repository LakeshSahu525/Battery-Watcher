import { CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { type XiaomiChecklistState } from '../logic/seedData';

interface CompatibilityViewProps {
  notificationPermission: NotificationPermission | 'unsupported';
  vibrationSupported: boolean;
  browserBatterySupported: boolean;
  checklist: XiaomiChecklistState;
  onToggleChecklistItem: (key: keyof XiaomiChecklistState) => void;
  onRequestNotifications: () => void;
}

const XIAOMI_STEPS: Array<{
  key: keyof XiaomiChecklistState;
  title: string;
  guidance: string;
}> = [
  {
    key: 'autostart',
    title: 'Allow Background Autostart',
    guidance:
      'Open Settings → Apps → Manage apps → VoltGuard → Autostart (or Background autostart on HyperOS). Menu names vary by MIUI/HyperOS release.',
  },
  {
    key: 'unrestrictedBattery',
    title: 'Set Battery Saver to Unrestricted',
    guidance:
      'In App info → Battery saver, choose "No restrictions" so MIUI/HyperOS does not suspend charging or low-battery listeners in the background.',
  },
  {
    key: 'notificationChannels',
    title: 'Verify Notification Channels & Sound/Vibration',
    guidance:
      'Confirm Charging Reminders, Low-Battery Warnings, and Temperature Warnings are enabled with importance set to Default or High.',
  },
  {
    key: 'recentsLock',
    title: 'Lock App in Recents (If Needed on Device)',
    guidance:
      'Open the Recents switcher, long-press the VoltGuard card, and tap the Lock icon if your MIUI/HyperOS build aggressively clears background tasks.',
  },
  {
    key: 'systemChargeLimitChecked',
    title: 'Check Built-In System Charging Protection',
    guidance:
      'If your device includes native 80% / Nighttime Charging Protection under System Battery Settings, enable it there for hardware-level charge cutoff.',
  },
];

export function CompatibilityView({
  notificationPermission,
  vibrationSupported,
  browserBatterySupported,
  checklist,
  onToggleChecklistItem,
  onRequestNotifications,
}: CompatibilityViewProps) {
  const completedCount = Object.values(checklist).filter(Boolean).length;

  return (
    <div className="space-y-6">
      {/* Live Runtime Diagnostics */}
      <section
        aria-label="Runtime capability checks"
        className="rounded-xl border border-slate-800 bg-[#10141D] p-5"
      >
        <h1 className="text-lg font-semibold text-slate-100">
          Reliability &amp; Compatibility Diagnostics
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Verify runtime permissions and follow device-specific steps for reliable background reminders on Android and Xiaomi MIUI/HyperOS.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-slate-800 bg-[#0B0E16] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">
                Notification Permission
              </span>
              {notificationPermission === 'granted' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-400" aria-hidden="true" />
              )}
            </div>
            <div className="mt-1.5 text-sm font-semibold text-slate-100">
              {notificationPermission === 'granted'
                ? 'Granted'
                : notificationPermission === 'denied'
                  ? 'Denied in Browser'
                  : notificationPermission === 'unsupported'
                    ? 'In-App Shade Only'
                    : 'Permission Needed'}
            </div>
            {notificationPermission === 'default' ? (
              <button
                type="button"
                onClick={onRequestNotifications}
                className="mt-2.5 min-h-[34px] rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
              >
                Request Access
              </button>
            ) : null}
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0B0E16] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">
                Vibration Hardware API
              </span>
              {vibrationSupported ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Info className="h-4 w-4 text-slate-400" aria-hidden="true" />
              )}
            </div>
            <div className="mt-1.5 text-sm font-semibold text-slate-100">
              {vibrationSupported ? 'Available' : 'Desktop / Unsupported'}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Notifications still display even when vibration is unavailable.
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0B0E16] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">
                Web Battery Status API
              </span>
              {browserBatterySupported ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Info className="h-4 w-4 text-slate-400" aria-hidden="true" />
              )}
            </div>
            <div className="mt-1.5 text-sm font-semibold text-slate-100">
              {browserBatterySupported ? 'Supported' : 'Simulator Mode Active'}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Switch between Live Device and Simulator on the Dashboard.
            </p>
          </div>
        </div>
      </section>

      {/* Xiaomi MIUI / HyperOS Interactive Checklist */}
      <section
        aria-label="Xiaomi MIUI and HyperOS compatibility checklist"
        className="rounded-xl border border-slate-800 bg-[#10141D] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Xiaomi MIUI / HyperOS Setup Checklist
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Exact labels vary across MIUI and HyperOS versions. Track your setup progress locally:
            </p>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-cyan-300">
            {completedCount}/{XIAOMI_STEPS.length} completed
          </span>
        </div>

        <div className="mt-4 divide-y divide-slate-800/80">
          {XIAOMI_STEPS.map((step) => {
            const checked = checklist[step.key];
            return (
              <label
                key={step.key}
                className="flex cursor-pointer items-start gap-3.5 py-3.5 first:pt-1 last:pb-1"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleChecklistItem(step.key)}
                  className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-cyan-500"
                />
                <div>
                  <div
                    className={`text-sm font-medium ${
                      checked ? 'text-slate-300 line-through' : 'text-slate-100'
                    }`}
                  >
                    {step.title}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {step.guidance}
                  </p>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* Honest Platform & Hardware Limitations */}
      <section
        aria-label="Platform and hardware limitations"
        className="rounded-xl border border-slate-800 bg-[#10141D] p-5"
      >
        <h2 className="text-sm font-semibold text-slate-200">
          Honest Android &amp; Hardware Limitations
        </h2>
        <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-400">
          <li>
            <strong className="text-slate-200">No automatic physical charge cutoff:</strong>{' '}
            Standard third-party apps cannot disconnect power at 80% without root or OEM-privileged APIs. VoltGuard notifies and vibrates so you can unplug manually.
          </li>
          <li>
            <strong className="text-slate-200">Force-stop behavior:</strong>{' '}
            If the user explicitly force-stops an Android app in system settings, background receivers stop until the app is launched again.
          </li>
          <li>
            <strong className="text-slate-200">OEM battery management &amp; Battery Saver:</strong>{' '}
            Strict manufacturer task killers and Android Battery Saver may delay background work unless unrestricted battery access is granted.
          </li>
          <li>
            <strong className="text-slate-200">Privacy guarantee:</strong>{' '}
            Zero location, contacts, SMS, camera, microphone, or network permissions are used. All thresholds and session logs remain strictly local.
          </li>
        </ul>
      </section>
    </div>
  );
}
