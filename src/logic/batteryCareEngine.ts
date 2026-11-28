export type BatteryChargingStatus =
  | 'Charging'
  | 'Discharging'
  | 'Full'
  | 'Not charging'
  | 'Unknown';

export type ChargeSource = 'AC Fast' | 'USB' | 'Wireless' | 'Unplugged';

export type HapticPatternId = 'double_pulse' | 'triple_tap' | 'gentle_hum';

export type PresetId = 'daily_care' | 'travel' | 'gentle_desk' | 'custom';

export interface BatterySettings {
  reminderThreshold: number; // default 40
  criticalThreshold: number; // default 30
  criticalEnabled: boolean;
  targetThreshold: number; // default 80
  vibrationEnabled: boolean;
  hapticPattern: HapticPatternId;
  quietHoursEnabled: boolean;
  quietHoursStart: string; // "23:00"
  quietHoursEnd: string; // "07:00"
  temperatureWarningEnabled: boolean;
  temperatureThresholdC: number; // default 40
  historyEnabled: boolean;
}

export interface RawBatteryReading {
  level: number; // raw level from system
  scale: number; // raw scale from system (not assumed 100)
  status: BatteryChargingStatus;
  chargeSource: ChargeSource;
  temperatureC: number | null; // null represents Unavailable
  voltageMv: number | null;
  timestampMs: number;
}

export interface NormalizedBatteryState {
  percentage: number;
  status: BatteryChargingStatus;
  chargeSource: ChargeSource;
  temperatureC: number | null;
  voltageMv: number | null;
  isPlugged: boolean;
  isActivelyCharging: boolean;
  timestampMs: number;
}

export interface ActiveChargingSession {
  id: string;
  startTimeMs: number;
  startPercentage: number;
  currentPercentage: number;
  chargeSource: ChargeSource;
  targetReached: boolean;
  targetNotified: boolean;
  snoozedUntilMs: number | null;
  maxTemperatureC: number | null;
  temperatureWarned: boolean;
  /** Timestamp when status briefly paused while still plugged in */
  pausedSinceMs: number | null;
}

export interface ChargingSessionRecord {
  id: string;
  startTimeMs: number;
  endTimeMs: number;
  startPercentage: number;
  endPercentage: number;
  chargeSource: ChargeSource;
  targetThresholdAtEnd: number;
  targetReached: boolean;
  maxTemperatureC: number | null;
}

export interface CycleAlertState {
  lowReminderDelivered: boolean;
  criticalReminderDelivered: boolean;
}

export type NotificationCategory = 'charging' | 'low_battery' | 'temperature';

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  timestampMs: number;
  silent: boolean;
  vibratePattern: number[] | null;
  actions: Array<'dismiss' | 'snooze_15m' | 'top_up_10'>;
}

export interface EngineState {
  battery: NormalizedBatteryState;
  cycleAlerts: CycleAlertState;
  activeSession: ActiveChargingSession | null;
  notifications: AppNotification[];
  history: ChargingSessionRecord[];
}

export const LOW_BATTERY_HYSTERESIS_PCT = 3;
export const TEMP_HYSTERESIS_C = 3;
export const SESSION_PAUSE_GRACE_MS = 45_000;
export const SNOOZE_DURATION_MS = 15 * 60 * 1000;

export const DEFAULT_SETTINGS: BatterySettings = {
  reminderThreshold: 40,
  criticalThreshold: 30,
  criticalEnabled: true,
  targetThreshold: 80,
  vibrationEnabled: true,
  hapticPattern: 'double_pulse',
  quietHoursEnabled: false,
  quietHoursStart: '23:00',
  quietHoursEnd: '07:00',
  temperatureWarningEnabled: true,
  temperatureThresholdC: 40,
  historyEnabled: true,
};

export const THRESHOLD_PRESETS: Record<
  Exclude<PresetId, 'custom'>,
  { label: string; description: string; reminder: number; critical: number; target: number }
> = {
  daily_care: {
    label: 'Daily Care',
    description: 'Balanced post-replacement longevity window',
    reminder: 40,
    critical: 30,
    target: 80,
  },
  travel: {
    label: 'Travel Day',
    description: 'Extended headroom for long unplugged trips',
    reminder: 25,
    critical: 15,
    target: 90,
  },
  gentle_desk: {
    label: 'Gentle Desk',
    description: 'Narrow mid-band cycle for frequent desk top-ups',
    reminder: 45,
    critical: 30,
    target: 75,
  },
};

export const HAPTIC_PATTERNS: Record<
  HapticPatternId,
  { label: string; description: string; pattern: number[] }
> = {
  double_pulse: {
    label: 'Double Pulse',
    description: 'Two crisp pulses (recommended)',
    pattern: [120, 90, 180],
  },
  triple_tap: {
    label: 'Triple Tap',
    description: 'Three short, distinct taps',
    pattern: [75, 65, 75, 65, 110],
  },
  gentle_hum: {
    label: 'Gentle Hum',
    description: 'Single smooth 240 ms vibration',
    pattern: [240],
  },
};

export function calculateBatteryPercentage(level: number, scale: number): number {
  if (!Number.isFinite(level) || !Number.isFinite(scale) || scale <= 0) {
    return 0;
  }
  const raw = Math.round((level / scale) * 100);
  return Math.max(0, Math.min(100, raw));
}

export function normalizeBatteryReading(reading: RawBatteryReading): NormalizedBatteryState {
  const percentage = calculateBatteryPercentage(reading.level, reading.scale);
  const isPlugged = reading.chargeSource !== 'Unplugged';
  // Do not treat connected charger alone as active charging
  const isActivelyCharging = reading.status === 'Charging';
  return {
    percentage,
    status: reading.status,
    chargeSource: reading.chargeSource,
    temperatureC:
      reading.temperatureC !== null && Number.isFinite(reading.temperatureC)
        ? Number(reading.temperatureC.toFixed(1))
        : null,
    voltageMv: reading.voltageMv,
    isPlugged,
    isActivelyCharging,
    timestampMs: reading.timestampMs,
  };
}

export interface SettingsValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateSettings(settings: BatterySettings): SettingsValidationResult {
  const errors: string[] = [];

  if (settings.criticalThreshold < 1 || settings.criticalThreshold > 100) {
    errors.push('Critical-low threshold must be between 1% and 100%.');
  }
  if (settings.reminderThreshold < 1 || settings.reminderThreshold > 100) {
    errors.push('Charge reminder threshold must be between 1% and 100%.');
  }
  if (settings.targetThreshold < 1 || settings.targetThreshold > 100) {
    errors.push('Charging target must be between 1% and 100%.');
  }
  if (settings.criticalEnabled && settings.criticalThreshold >= settings.reminderThreshold) {
    errors.push('Critical-low threshold must be strictly lower than the charge reminder threshold.');
  }
  if (settings.targetThreshold <= settings.reminderThreshold) {
    errors.push('Charging target must be greater than the charge reminder threshold.');
  }
  if (settings.temperatureThresholdC < 30 || settings.temperatureThresholdC > 55) {
    errors.push('Temperature warning threshold must be between 30°C and 55°C.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function detectPreset(settings: BatterySettings): PresetId {
  for (const [id, preset] of Object.entries(THRESHOLD_PRESETS) as Array<
    [Exclude<PresetId, 'custom'>, (typeof THRESHOLD_PRESETS)[Exclude<PresetId, 'custom'>]]
  >) {
    if (
      settings.reminderThreshold === preset.reminder &&
      settings.criticalThreshold === preset.critical &&
      settings.targetThreshold === preset.target
    ) {
      return id;
    }
  }
  return 'custom';
}

export function isWithinQuietHours(timestampMs: number, settings: BatterySettings): boolean {
  if (!settings.quietHoursEnabled) {
    return false;
  }
  const parseMinutes = (hhmm: string): number => {
    const [hStr, mStr] = hhmm.split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
    return h * 60 + m;
  };
  const date = new Date(timestampMs);
  const currentMin = date.getHours() * 60 + date.getMinutes();
  const startMin = parseMinutes(settings.quietHoursStart);
  const endMin = parseMinutes(settings.quietHoursEnd);

  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return currentMin >= startMin && currentMin < endMin;
  }
  // Overnight wrap (e.g. 23:00 to 07:00)
  return currentMin >= startMin || currentMin < endMin;
}

export interface DashboardVerdict {
  headline: string;
  detail: string;
  tone: 'optimal' | 'charge_soon' | 'critical' | 'unplug' | 'thermal';
}

export function computeDashboardVerdict(
  battery: NormalizedBatteryState,
  settings: BatterySettings,
  activeSession: ActiveChargingSession | null,
): DashboardVerdict {
  if (
    settings.temperatureWarningEnabled &&
    battery.temperatureC !== null &&
    battery.temperatureC >= settings.temperatureThresholdC &&
    battery.isActivelyCharging
  ) {
    return {
      headline: 'Warm while charging — consider unplugging',
      detail: `Battery temperature reached ${battery.temperatureC.toFixed(1)}°C (limit ${settings.temperatureThresholdC}°C). Let the device cool before continuing.`,
      tone: 'thermal',
    };
  }

  if (battery.isActivelyCharging || battery.status === 'Full') {
    if (battery.percentage >= settings.targetThreshold) {
      return {
        headline: 'Target reached — unplug charger',
        detail: `Battery is at ${battery.percentage}% (target ${settings.targetThreshold}%). Disconnect when ready to follow your charging limit.`,
        tone: 'unplug',
      };
    }
    const remainingPct = Math.max(0, settings.targetThreshold - battery.percentage);
    return {
      headline: `Charging toward ${settings.targetThreshold}% limit`,
      detail: `${remainingPct}% remaining until your configured charging target${activeSession ? ` via ${activeSession.chargeSource}` : ''}.`,
      tone: 'optimal',
    };
  }

  if (settings.criticalEnabled && battery.percentage <= settings.criticalThreshold) {
    return {
      headline: 'Critical level — plug in soon',
      detail: `Battery is at ${battery.percentage}%, at or below your ${settings.criticalThreshold}% critical threshold.`,
      tone: 'critical',
    };
  }

  if (battery.percentage < settings.reminderThreshold) {
    return {
      headline: 'Charge recommended',
      detail: `Battery fell below your ${settings.reminderThreshold}% reminder threshold.`,
      tone: 'charge_soon',
    };
  }

  return {
    headline: 'Optimal range — continue using',
    detail: `Battery is comfortably between ${settings.reminderThreshold}% and ${settings.targetThreshold}%.`,
    tone: 'optimal',
  };
}

export function estimateMinutesToTarget(
  battery: NormalizedBatteryState,
  session: ActiveChargingSession | null,
  targetThreshold: number,
): number | null {
  if (!battery.isActivelyCharging || battery.percentage >= targetThreshold) {
    return null;
  }
  const remaining = targetThreshold - battery.percentage;
  if (session && session.currentPercentage > session.startPercentage) {
    const elapsedMin = Math.max(0.25, (battery.timestampMs - session.startTimeMs) / 60_000);
    const observedRate = (session.currentPercentage - session.startPercentage) / elapsedMin;
    if (observedRate > 0.15) {
      return Math.max(1, Math.round(remaining / observedRate));
    }
  }
  // Fallback nominal rate by charge source (% per minute)
  const fallbackRate =
    battery.chargeSource === 'AC Fast'
      ? 1.4
      : battery.chargeSource === 'Wireless'
        ? 0.65
        : 0.45;
  return Math.max(1, Math.round(remaining / fallbackRate));
}

function createNotificationId(category: NotificationCategory, timestampMs: number): string {
  return `${category}-${timestampMs}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface ProcessReadingOutput {
  nextState: EngineState;
  emittedNotifications: AppNotification[];
}

export function processBatteryReading(
  prevState: EngineState,
  reading: RawBatteryReading,
  settings: BatterySettings,
): ProcessReadingOutput {
  const nextBattery = normalizeBatteryReading(reading);
  const quiet = isWithinQuietHours(reading.timestampMs, settings);
  const emitted: AppNotification[] = [];

  let notifications = [...prevState.notifications];
  let history = [...prevState.history];
  let cycleAlerts: CycleAlertState = { ...prevState.cycleAlerts };
  let activeSession: ActiveChargingSession | null = prevState.activeSession
    ? { ...prevState.activeSession }
    : null;

  // 1. Low-battery state machine & hysteresis
  if (nextBattery.isActivelyCharging) {
    // Auto-dismiss stale low-battery alerts when charging starts
    notifications = notifications.filter((n) => n.category !== 'low_battery');
    // Reset low-battery reminder state once actively charging or above threshold + hysteresis
    if (nextBattery.percentage >= settings.reminderThreshold) {
      cycleAlerts.lowReminderDelivered = false;
    }
    if (nextBattery.percentage > settings.criticalThreshold) {
      cycleAlerts.criticalReminderDelivered = false;
    }
  } else {
    // Discharging / Not charging: apply hysteresis reset when battery rises above threshold + 3%
    if (nextBattery.percentage >= settings.reminderThreshold + LOW_BATTERY_HYSTERESIS_PCT) {
      cycleAlerts.lowReminderDelivered = false;
      notifications = notifications.filter((n) => n.category !== 'low_battery');
    }
    if (nextBattery.percentage >= settings.criticalThreshold + LOW_BATTERY_HYSTERESIS_PCT) {
      cycleAlerts.criticalReminderDelivered = false;
    }

    // Critical-low check (at or below criticalThreshold)
    if (
      settings.criticalEnabled &&
      nextBattery.percentage <= settings.criticalThreshold &&
      !cycleAlerts.criticalReminderDelivered
    ) {
      const note: AppNotification = {
        id: createNotificationId('low_battery', reading.timestampMs),
        category: 'low_battery',
        title: `Critical battery (${nextBattery.percentage}%)`,
        message: `Battery is at or below ${settings.criticalThreshold}%. Consider charging soon.`,
        timestampMs: reading.timestampMs,
        silent: quiet,
        vibratePattern: null,
        actions: ['dismiss'],
      };
      notifications = [note, ...notifications.filter((n) => n.category !== 'low_battery')];
      emitted.push(note);
      cycleAlerts.criticalReminderDelivered = true;
      // Avoid emitting both 40% and 30% simultaneously on a sudden jump
      cycleAlerts.lowReminderDelivered = true;
    } else if (
      nextBattery.percentage < settings.reminderThreshold &&
      !cycleAlerts.lowReminderDelivered
    ) {
      const note: AppNotification = {
        id: createNotificationId('low_battery', reading.timestampMs),
        category: 'low_battery',
        title: `Low battery (${nextBattery.percentage}%)`,
        message: `Battery is below ${settings.reminderThreshold}%. Consider charging your phone.`,
        timestampMs: reading.timestampMs,
        silent: quiet,
        vibratePattern: null,
        actions: ['dismiss'],
      };
      notifications = [note, ...notifications.filter((n) => n.category !== 'low_battery')];
      emitted.push(note);
      cycleAlerts.lowReminderDelivered = true;
    }
  }

  // 2. Charging session lifecycle
  if (nextBattery.isActivelyCharging) {
    if (!activeSession) {
      activeSession = {
        id: `session-${reading.timestampMs}`,
        startTimeMs: reading.timestampMs,
        startPercentage: nextBattery.percentage,
        currentPercentage: nextBattery.percentage,
        chargeSource: nextBattery.chargeSource,
        targetReached: nextBattery.percentage >= settings.targetThreshold,
        targetNotified: false,
        snoozedUntilMs: null,
        maxTemperatureC: nextBattery.temperatureC,
        temperatureWarned: false,
        pausedSinceMs: null,
      };
    } else {
      activeSession.currentPercentage = nextBattery.percentage;
      activeSession.chargeSource = nextBattery.chargeSource;
      activeSession.pausedSinceMs = null;
      if (nextBattery.temperatureC !== null) {
        activeSession.maxTemperatureC =
          activeSession.maxTemperatureC === null
            ? nextBattery.temperatureC
            : Math.max(activeSession.maxTemperatureC, nextBattery.temperatureC);
      }
      if (nextBattery.percentage >= settings.targetThreshold) {
        activeSession.targetReached = true;
      }
    }

    // Check if target notification should fire (once per session, or after snooze expires)
    const snoozeExpired =
      activeSession.snoozedUntilMs !== null && reading.timestampMs >= activeSession.snoozedUntilMs;

    const shouldNotifyTarget =
      nextBattery.percentage >= settings.targetThreshold &&
      (!activeSession.targetNotified || snoozeExpired);

    if (shouldNotifyTarget) {
      const pattern =
        settings.vibrationEnabled && !quiet
          ? HAPTIC_PATTERNS[settings.hapticPattern].pattern
          : null;
      const actions: AppNotification['actions'] =
        settings.targetThreshold < 100 && nextBattery.percentage < 100
          ? ['dismiss', 'snooze_15m', 'top_up_10']
          : ['dismiss', 'snooze_15m'];

      const note: AppNotification = {
        id: createNotificationId('charging', reading.timestampMs),
        category: 'charging',
        title: `Charging target reached (${nextBattery.percentage}%)`,
        message: `Battery reached ${settings.targetThreshold}%. Unplug your charger to follow your charging limit.`,
        timestampMs: reading.timestampMs,
        silent: quiet,
        vibratePattern: pattern,
        actions,
      };
      notifications = [note, ...notifications.filter((n) => n.category !== 'charging')];
      emitted.push(note);
      activeSession.targetNotified = true;
      activeSession.targetReached = true;
      activeSession.snoozedUntilMs = null;
    }

    // Temperature warning while actively charging with hysteresis re-arm
    if (settings.temperatureWarningEnabled && nextBattery.temperatureC !== null) {
      if (
        nextBattery.temperatureC <= settings.temperatureThresholdC - TEMP_HYSTERESIS_C
      ) {
        activeSession.temperatureWarned = false;
      } else if (
        nextBattery.temperatureC >= settings.temperatureThresholdC &&
        !activeSession.temperatureWarned
      ) {
        const note: AppNotification = {
          id: createNotificationId('temperature', reading.timestampMs),
          category: 'temperature',
          title: `Warm battery (${nextBattery.temperatureC.toFixed(1)}°C)`,
          message:
            'Your phone is getting warm while charging. Consider disconnecting the charger and letting it cool.',
          timestampMs: reading.timestampMs,
          silent: quiet,
          vibratePattern: null,
          actions: ['dismiss'],
        };
        notifications = [note, ...notifications.filter((n) => n.category !== 'temperature')];
        emitted.push(note);
        activeSession.temperatureWarned = true;
      }
    }
  } else if (activeSession) {
    // Keep session open if battery reached Full while still plugged, or during brief pause grace window
    const isFullWhilePlugged = nextBattery.isPlugged && nextBattery.status === 'Full';
    const isGracePause =
      nextBattery.isPlugged &&
      nextBattery.status === 'Not charging' &&
      (activeSession.pausedSinceMs === null ||
        reading.timestampMs - activeSession.pausedSinceMs < SESSION_PAUSE_GRACE_MS);

    if (isFullWhilePlugged) {
      activeSession.currentPercentage = nextBattery.percentage;
      activeSession.pausedSinceMs = null;
      if (nextBattery.percentage >= settings.targetThreshold) {
        activeSession.targetReached = true;
      }
    } else if (isGracePause) {
      activeSession.pausedSinceMs = activeSession.pausedSinceMs ?? reading.timestampMs;
      activeSession.currentPercentage = nextBattery.percentage;
    } else {
      // End session: save summary if history enabled, reset session flags, auto-dismiss 80% notification
      if (settings.historyEnabled) {
        const record: ChargingSessionRecord = {
          id: activeSession.id,
          startTimeMs: activeSession.startTimeMs,
          endTimeMs: reading.timestampMs,
          startPercentage: activeSession.startPercentage,
          endPercentage: nextBattery.percentage,
          chargeSource: activeSession.chargeSource,
          targetThresholdAtEnd: settings.targetThreshold,
          targetReached: activeSession.targetReached || nextBattery.percentage >= settings.targetThreshold,
          maxTemperatureC: activeSession.maxTemperatureC,
        };
        history = [record, ...history];
      }
      activeSession = null;
      notifications = notifications.filter(
        (n) => n.category !== 'charging' && n.category !== 'temperature',
      );
    }
  }

  return {
    nextState: {
      battery: nextBattery,
      cycleAlerts,
      activeSession,
      notifications,
      history,
    },
    emittedNotifications: emitted,
  };
}

/**
 * Re-evaluates active state when user updates thresholds mid-session or mid-discharge.
 */
export function applySettingsChange(
  state: EngineState,
  nextSettings: BatterySettings,
  timestampMs: number,
): ProcessReadingOutput {
  let updatedState: EngineState = {
    ...state,
    activeSession: state.activeSession ? { ...state.activeSession } : null,
    cycleAlerts: { ...state.cycleAlerts },
    history: nextSettings.historyEnabled ? state.history : state.history,
  };

  // If user raised target above current battery level mid-session, re-arm target alert
  if (
    updatedState.activeSession &&
    updatedState.battery.percentage < nextSettings.targetThreshold
  ) {
    updatedState.activeSession.targetNotified = false;
    updatedState.activeSession.targetReached = false;
    updatedState.activeSession.snoozedUntilMs = null;
  }

  return processBatteryReading(
    updatedState,
    {
      level: updatedState.battery.percentage,
      scale: 100,
      status: updatedState.battery.status,
      chargeSource: updatedState.battery.chargeSource,
      temperatureC: updatedState.battery.temperatureC,
      voltageMv: updatedState.battery.voltageMv,
      timestampMs,
    },
    nextSettings,
  );
}

export function snoozeTargetNotification(
  state: EngineState,
  notificationId: string,
  nowMs: number,
): EngineState {
  return {
    ...state,
    notifications: state.notifications.filter((n) => n.id !== notificationId),
    activeSession: state.activeSession
      ? {
          ...state.activeSession,
          snoozedUntilMs: nowMs + SNOOZE_DURATION_MS,
        }
      : null,
  };
}

export function dismissNotification(state: EngineState, notificationId: string): EngineState {
  return {
    ...state,
    notifications: state.notifications.filter((n) => n.id !== notificationId),
  };
}

export interface HistorySummary {
  totalSessions: number;
  targetHitCount: number;
  targetHitRatePct: number;
  averageDurationMin: number;
  peakTemperatureC: number | null;
}

export function summarizeHistory(history: ChargingSessionRecord[]): HistorySummary {
  if (history.length === 0) {
    return {
      totalSessions: 0,
      targetHitCount: 0,
      targetHitRatePct: 0,
      averageDurationMin: 0,
      peakTemperatureC: null,
    };
  }
  const targetHitCount = history.filter((h) => h.targetReached).length;
  const totalDurationMs = history.reduce(
    (sum, h) => sum + Math.max(0, h.endTimeMs - h.startTimeMs),
    0,
  );
  const temps = history
    .map((h) => h.maxTemperatureC)
    .filter((t): t is number => t !== null);
  return {
    totalSessions: history.length,
    targetHitCount,
    targetHitRatePct: Math.round((targetHitCount / history.length) * 100),
    averageDurationMin: Math.round(totalDurationMs / history.length / 60_000),
    peakTemperatureC: temps.length > 0 ? Math.max(...temps) : null,
  };
}
