import {
  AlertTriangle,
  BatteryCharging,
  Bell,
  CheckCircle2,
  Flame,
  Info,
  Pause,
  Play,
  SlidersHorizontal,
  Thermometer,
  Zap,
} from 'lucide-react';
import {
  type ActiveChargingSession,
  type AppNotification,
  type BatteryChargingStatus,
  type BatterySettings,
  type ChargeSource,
  type CycleAlertState,
  type NormalizedBatteryState,
  computeDashboardVerdict,
  estimateMinutesToTarget,
} from '../logic/batteryCareEngine';
import { BatteryArcGauge } from './BatteryArcGauge';

export type TelemetrySourceMode = 'simulator' | 'browser_battery';

interface DashboardViewProps {
  battery: NormalizedBatteryState;
  settings: BatterySettings;
  activeSession: ActiveChargingSession | null;
  cycleAlerts: CycleAlertState;
  notifications: AppNotification[];
  telemetryMode: TelemetrySourceMode;
  browserBatterySupported: boolean;
  playbackSpeed: 0 | 1 | 15;
  notificationPermission: NotificationPermission | 'unsupported';
  onSetTelemetryMode: (mode: TelemetrySourceMode) => void;
  onSetPlaybackSpeed: (speed: 0 | 1 | 15) => void;
  onManualUpdate: (patch: {
    percentage?: number;
    status?: BatteryChargingStatus;
    chargeSource?: ChargeSource;
    temperatureC?: number | null;
  }) => void;
  onDismissNotification: (id: string) => void;
  onSnoozeNotification: (id: string) => void;
  onTopUpTarget: (id: string) => void;
  onOpenSettings: () => void;
  onOpenCompatibility: () => void;
  onRequestBrowserNotifications: () => void;
  onTriggerTestHaptic: () => void;
}

function formatDurationMin(startMs: number, endMs: number): string {
  const totalSec = Math.max(0, Math.floor((endMs - startMs) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs.toString().padStart(2, '0')}s`;
}

function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function DashboardView({
  battery,
  settings,
  activeSession,
  cycleAlerts,
  notifications,
  telemetryMode,
  browserBatterySupported,
  playbackSpeed,
  notificationPermission,
  onSetTelemetryMode,
  onSetPlaybackSpeed,
  onManualUpdate,
  onDismissNotification,
  onSnoozeNotification,
  onTopUpTarget,
  onOpenSettings,
  onOpenCompatibility,
  onRequestBrowserNotifications,
  onTriggerTestHaptic,
}: DashboardViewProps) {
  const verdict = computeDashboardVerdict(battery, settings, activeSession);
  const etaMinutes = estimateMinutesToTarget(battery, activeSession, settings.targetThreshold);

  const verdictStyles = {
    optimal: 'border-cyan-500/30 bg-cyan-950/20 text-cyan-200',
    unplug: 'border-emerald-500/40 bg-emerald-950/25 text-emerald-200',
    charge_soon: 'border-amber-500/40 bg-amber-950/25 text-amber-200',
    thermal: 'border-amber-500/50 bg-amber-950/30 text-amber-200',
    critical: 'border-rose-500/50 bg-rose-950/30 text-rose-200',
  }[verdict.tone];

  const VerdictIcon =
    verdict.tone === 'unplug'
      ? CheckCircle2
      : verdict.tone === 'thermal'
        ? Flame
        : verdict.tone === 'charge_soon' || verdict.tone === 'critical'
          ? AlertTriangle
          : battery.isActivelyCharging
            ? BatteryCharging
            : Info;

  return (
    <div className="space-y-6">
      {/* Primary Verdict Strip */}
      <section
        aria-label="Current charging guidance"
        className={`flex flex-col justify-between gap-4 rounded-xl border px-5 py-4 sm:flex-row sm:items-center ${verdictStyles}`}
      >
        <div className="flex items-start gap-3.5">
          <VerdictIcon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <h1 className="text-base font-semibold tracking-tight text-slate-100 sm:text-lg">
              {verdict.headline}
            </h1>
            <p className="mt-0.5 text-sm text-slate-300">{verdict.detail}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700/80 bg-[#10141D] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800/80"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Thresholds
          </button>
        </div>
      </section>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Left: Battery Gauge + 4 Telemetry Readouts */}
        <section
          aria-label="Battery telemetry"
          className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#10141D] p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-200">Battery Telemetry</h2>
            <span className="font-mono-tabular text-xs text-slate-400">
              {telemetryMode === 'browser_battery' ? 'Browser API' : 'Device Simulator'}
            </span>
          </div>

          <BatteryArcGauge
            percentage={battery.percentage}
            status={battery.status}
            chargeSource={battery.chargeSource}
            settings={settings}
            tone={verdict.tone}
          />

          {/* 4-cell precision readout strip */}
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800/90 pt-4 sm:grid-cols-4 lg:grid-cols-2">
            <div>
              <div className="text-xs text-slate-400">Temperature</div>
              <div className="mt-1 flex items-baseline gap-1 font-mono-tabular text-lg font-semibold text-slate-100">
                {battery.temperatureC !== null ? (
                  <>
                    <span
                      className={
                        settings.temperatureWarningEnabled &&
                        battery.temperatureC >= settings.temperatureThresholdC
                          ? 'text-amber-400'
                          : 'text-slate-100'
                      }
                    >
                      {battery.temperatureC.toFixed(1)}
                    </span>
                    <span className="text-xs font-normal text-slate-400">°C</span>
                  </>
                ) : (
                  <span className="text-sm font-medium text-slate-400">Unavailable</span>
                )}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-400">Voltage</div>
              <div className="mt-1 flex items-baseline gap-1 font-mono-tabular text-lg font-semibold text-slate-100">
                {battery.voltageMv !== null ? (
                  <>
                    <span>{(battery.voltageMv / 1000).toFixed(2)}</span>
                    <span className="text-xs font-normal text-slate-400">V</span>
                  </>
                ) : (
                  <span className="text-sm font-medium text-slate-400">Unavailable</span>
                )}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-400">Charge Reminder</div>
              <div className="mt-1 font-mono-tabular text-lg font-semibold text-slate-100">
                {settings.reminderThreshold}
                <span className="ml-0.5 text-xs font-normal text-slate-400">%</span>
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-400">Target Limit</div>
              <div className="mt-1 font-mono-tabular text-lg font-semibold text-slate-100">
                {settings.targetThreshold}
                <span className="ml-0.5 text-xs font-normal text-slate-400">%</span>
              </div>
            </div>
          </div>

          <p className="mt-4 border-t border-slate-800/80 pt-3 text-xs leading-relaxed text-slate-400">
            Reminder assistant only. Standard apps cannot physically cut charging power—unplug when notified or enable your device&apos;s built-in charge limit.
          </p>
        </section>

        {/* Right: Session Status + Notification Feed + Telemetry Controls */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          {/* Active Session or Discharge Cycle Status */}
          <section
            aria-label="Session and monitoring status"
            className="rounded-xl border border-slate-800 bg-[#10141D] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-200">
                {activeSession ? 'Active Charging Session' : 'Discharge Cycle Monitor'}
              </h2>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span>
                  System Alerts:{' '}
                  <strong
                    className={
                      notificationPermission === 'granted'
                        ? 'text-emerald-400'
                        : notificationPermission === 'denied'
                          ? 'text-amber-300'
                          : 'text-amber-300'
                    }
                  >
                    {notificationPermission === 'granted'
                      ? 'Allowed'
                      : notificationPermission === 'denied'
                        ? 'In-App Only'
                        : notificationPermission === 'unsupported'
                          ? 'In-App Only'
                          : 'Not Requested'}
                  </strong>
                </span>
                {notificationPermission === 'default' ? (
                  <button
                    type="button"
                    onClick={onRequestBrowserNotifications}
                    className="font-medium text-cyan-400 underline-offset-2 hover:underline"
                  >
                    Allow
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={onOpenCompatibility}
                  className="font-medium text-slate-300 underline-offset-2 hover:text-cyan-300 hover:underline"
                >
                  Reliability Check
                </button>
              </div>
            </div>

            {activeSession ? (
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <div className="text-xs text-slate-400">Progress</div>
                  <div className="mt-1 font-mono-tabular text-base font-semibold text-slate-100">
                    {activeSession.startPercentage}% → {activeSession.currentPercentage}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Elapsed</div>
                  <div className="mt-1 font-mono-tabular text-base font-semibold text-slate-100">
                    {formatDurationMin(activeSession.startTimeMs, battery.timestampMs)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Est. to {settings.targetThreshold}%</div>
                  <div className="mt-1 font-mono-tabular text-base font-semibold text-slate-100">
                    {etaMinutes !== null ? `~${etaMinutes} min` : 'Reached'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Target Alert</div>
                  <div className="mt-1 text-sm font-medium text-slate-100">
                    {activeSession.snoozedUntilMs !== null
                      ? `Snoozed until ${formatTime(activeSession.snoozedUntilMs)}`
                      : activeSession.targetNotified
                        ? 'Delivered (1/1)'
                        : `Armed at ${settings.targetThreshold}%`}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <div className="text-xs text-slate-400">Normal Reminder ({settings.reminderThreshold}%)</div>
                  <div className="mt-1 text-sm font-medium text-slate-100">
                    {cycleAlerts.lowReminderDelivered
                      ? 'Delivered this cycle'
                      : `Armed below ${settings.reminderThreshold}%`}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Critical Reminder ({settings.criticalThreshold}%)</div>
                  <div className="mt-1 text-sm font-medium text-slate-100">
                    {!settings.criticalEnabled
                      ? 'Disabled'
                      : cycleAlerts.criticalReminderDelivered
                        ? 'Delivered this cycle'
                        : `Armed at ≤${settings.criticalThreshold}%`}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Thermal Guard ({settings.temperatureThresholdC}°C)</div>
                  <div className="mt-1 text-sm font-medium text-slate-100">
                    {settings.temperatureWarningEnabled
                      ? 'Active while charging'
                      : 'Disabled'}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Notification Shade (Live Alerts & Quick Actions) */}
          <section
            aria-label="Active reminders and notifications"
            className="rounded-xl border border-slate-800 bg-[#10141D] p-5"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-200">
                  Notification Shade
                </h2>
              </div>
              <button
                type="button"
                onClick={onTriggerTestHaptic}
                className="min-h-[36px] whitespace-nowrap rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:bg-slate-800"
              >
                Test Haptic Cue
              </button>
            </div>

            {notifications.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">
                No active reminders. Alerts appear here once per discharge cycle or charging session without duplicates.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {notifications.map((note) => (
                  <li
                    key={note.id}
                    className="rounded-lg border border-slate-700/80 bg-[#0B0E16] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <span className="font-medium text-cyan-300">
                        {note.category === 'charging'
                          ? 'Charging Reminder'
                          : note.category === 'temperature'
                            ? 'Temperature Warning'
                            : 'Low-Battery Warning'}
                      </span>
                      <span className="font-mono-tabular">
                        {formatTime(note.timestampMs)}
                        {note.silent ? ' · Silent (Quiet Hours)' : ''}
                        {note.vibratePattern ? ' · Vibrated' : ''}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-semibold text-slate-100">
                      {note.title}
                    </div>
                    <p className="mt-1 text-sm text-slate-300">{note.message}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {note.actions.includes('snooze_15m') ? (
                        <button
                          type="button"
                          onClick={() => onSnoozeNotification(note.id)}
                          className="min-h-[38px] rounded-md border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700"
                        >
                          Snooze 15m
                        </button>
                      ) : null}
                      {note.actions.includes('top_up_10') ? (
                        <button
                          type="button"
                          onClick={() => onTopUpTarget(note.id)}
                          className="min-h-[38px] rounded-md border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 transition-colors hover:bg-cyan-500/20"
                        >
                          Top Up +10%
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => onDismissNotification(note.id)}
                        className="min-h-[38px] rounded-md border border-slate-700/70 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800"
                      >
                        Dismiss
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Interactive Device Telemetry Workbench */}
          <section
            aria-label="Interactive battery telemetry controls"
            className="rounded-xl border border-slate-800 bg-[#10141D] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-200">
                  Interactive Battery Bench
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Test charge/discharge cycles, temperature spikes, and boundary fluctuations live.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#07090E] p-1">
                <button
                  type="button"
                  onClick={() => onSetTelemetryMode('simulator')}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    telemetryMode === 'simulator'
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Simulator
                </button>
                <button
                  type="button"
                  disabled={!browserBatterySupported}
                  onClick={() => onSetTelemetryMode('browser_battery')}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    telemetryMode === 'browser_battery'
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {browserBatterySupported ? 'Live Device' : 'Live N/A'}
                </button>
              </div>
            </div>

            {telemetryMode === 'simulator' ? (
              <div className="mt-4 space-y-4">
                {/* Level scrubber + playback */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="sim-level-slider" className="font-medium text-slate-300">
                      Battery Percentage
                    </label>
                    <span className="font-mono-tabular font-semibold text-cyan-300">
                      {battery.percentage}%
                    </span>
                  </div>
                  <input
                    id="sim-level-slider"
                    type="range"
                    min={0}
                    max={100}
                    value={battery.percentage}
                    onChange={(e) =>
                      onManualUpdate({ percentage: Number(e.target.value) })
                    }
                    className="mt-2 w-full cursor-pointer"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {[28, 39, 41, 78, 80, 85].map((presetPct) => (
                        <button
                          key={presetPct}
                          type="button"
                          onClick={() => onManualUpdate({ percentage: presetPct })}
                          className="min-h-[32px] rounded border border-slate-700/80 bg-[#0B0E16] px-2.5 py-1 font-mono-tabular text-xs text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300"
                        >
                          {presetPct}%
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-slate-400">Auto-cycle:</span>
                      {([0, 1, 15] as const).map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => onSetPlaybackSpeed(spd)}
                          className={`inline-flex min-h-[32px] items-center gap-1 rounded border px-2.5 py-1 font-mono-tabular text-xs transition-colors ${
                            playbackSpeed === spd
                              ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                              : 'border-slate-700/80 bg-[#0B0E16] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {spd === 0 ? (
                            <>
                              <Pause className="h-3 w-3" aria-hidden="true" />
                              Off
                            </>
                          ) : (
                            <>
                              <Play className="h-3 w-3" aria-hidden="true" />
                              {spd}x
                            </>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Charger type & status + Temperature */}
                <div className="grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="sim-charge-source"
                      className="flex items-center gap-1.5 text-xs font-medium text-slate-300"
                    >
                      <Zap className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      Charger &amp; Status
                    </label>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <select
                        id="sim-charge-source"
                        value={battery.chargeSource}
                        onChange={(e) => {
                          const src = e.target.value as ChargeSource;
                          onManualUpdate({
                            chargeSource: src,
                            status: src === 'Unplugged' ? 'Discharging' : 'Charging',
                          });
                        }}
                        className="min-h-[38px] rounded-lg border border-slate-700 bg-[#0B0E16] px-2.5 text-xs text-slate-200"
                      >
                        <option value="Unplugged">Unplugged</option>
                        <option value="AC Fast">AC Fast</option>
                        <option value="USB">USB</option>
                        <option value="Wireless">Wireless</option>
                      </select>

                      <select
                        aria-label="Battery state"
                        value={battery.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value as BatteryChargingStatus;
                          onManualUpdate({
                            status: nextStatus,
                            chargeSource:
                              nextStatus === 'Discharging'
                                ? 'Unplugged'
                                : battery.chargeSource === 'Unplugged'
                                  ? 'AC Fast'
                                  : battery.chargeSource,
                          });
                        }}
                        className="min-h-[38px] rounded-lg border border-slate-700 bg-[#0B0E16] px-2.5 text-xs text-slate-200"
                      >
                        <option value="Discharging">Discharging</option>
                        <option value="Charging">Charging</option>
                        <option value="Not charging">Not charging</option>
                        <option value="Full">Full</option>
                        <option value="Unknown">Unknown</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="sim-temp-slider"
                        className="flex items-center gap-1.5 font-medium text-slate-300"
                      >
                        <Thermometer className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        Battery Temp
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          onManualUpdate({
                            temperatureC: battery.temperatureC === null ? 33.0 : null,
                          })
                        }
                        className="text-xs text-cyan-400 hover:underline"
                      >
                        {battery.temperatureC === null ? 'Restore Sensor' : 'Simulate Unavailable'}
                      </button>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <input
                        id="sim-temp-slider"
                        type="range"
                        min={22}
                        max={48}
                        step={0.5}
                        disabled={battery.temperatureC === null}
                        value={battery.temperatureC ?? 32}
                        onChange={(e) =>
                          onManualUpdate({ temperatureC: Number(e.target.value) })
                        }
                        className="w-full cursor-pointer disabled:opacity-40"
                      />
                      <span className="w-16 text-right font-mono-tabular text-xs text-slate-200">
                        {battery.temperatureC !== null
                          ? `${battery.temperatureC.toFixed(1)}°C`
                          : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-300">
                Reading live battery level and charging status from your browser&apos;s Battery Status API. Note that desktop browsers typically do not expose battery temperature sensors, so temperature displays as Unavailable when omitted by hardware.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
