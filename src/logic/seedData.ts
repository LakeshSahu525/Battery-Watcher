import {
  type ChargingSessionRecord,
  DEFAULT_SETTINGS,
  type EngineState,
} from './batteryCareEngine';

export interface XiaomiChecklistState {
  autostart: boolean;
  unrestrictedBattery: boolean;
  notificationChannels: boolean;
  recentsLock: boolean;
  systemChargeLimitChecked: boolean;
}

export const DEFAULT_XIAOMI_CHECKLIST: XiaomiChecklistState = {
  autostart: true,
  unrestrictedBattery: true,
  notificationChannels: true,
  recentsLock: false,
  systemChargeLimitChecked: false,
};

export function createSeedHistory(nowMs: number): ChargingSessionRecord[] {
  const min = 60_000;
  const hr = 60 * min;
  return [
    {
      id: 'seed-session-1',
      startTimeMs: nowMs - 6 * hr - 34 * min,
      endTimeMs: nowMs - 6 * hr,
      startPercentage: 36,
      endPercentage: 80,
      chargeSource: 'AC Fast',
      targetThresholdAtEnd: 80,
      targetReached: true,
      maxTemperatureC: 36.8,
    },
    {
      id: 'seed-session-2',
      startTimeMs: nowMs - 22 * hr - 48 * min,
      endTimeMs: nowMs - 22 * hr,
      startPercentage: 31,
      endPercentage: 81,
      chargeSource: 'Wireless',
      targetThresholdAtEnd: 80,
      targetReached: true,
      maxTemperatureC: 40.4,
    },
    {
      id: 'seed-session-3',
      startTimeMs: nowMs - 43 * hr - 22 * min,
      endTimeMs: nowMs - 43 * hr,
      startPercentage: 44,
      endPercentage: 69,
      chargeSource: 'USB',
      targetThresholdAtEnd: 80,
      targetReached: false,
      maxTemperatureC: 34.1,
    },
    {
      id: 'seed-session-4',
      startTimeMs: nowMs - 68 * hr - 39 * min,
      endTimeMs: nowMs - 68 * hr,
      startPercentage: 28,
      endPercentage: 80,
      chargeSource: 'AC Fast',
      targetThresholdAtEnd: 80,
      targetReached: true,
      maxTemperatureC: 37.5,
    },
  ];
}

export function createInitialEngineState(nowMs: number): EngineState {
  return {
    battery: {
      percentage: 64,
      status: 'Discharging',
      chargeSource: 'Unplugged',
      temperatureC: 31.8,
      voltageMv: 3945,
      isPlugged: false,
      isActivelyCharging: false,
      timestampMs: nowMs,
    },
    cycleAlerts: {
      lowReminderDelivered: false,
      criticalReminderDelivered: false,
    },
    activeSession: null,
    notifications: [],
    history: createSeedHistory(nowMs),
  };
}

export const STORAGE_KEYS = {
  settings: 'voltguard.settings.v1',
  history: 'voltguard.history.v1',
  xiaomiChecklist: 'voltguard.xiaomiChecklist.v1',
} as const;

export function loadPersistedSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function loadPersistedHistory(nowMs: number): ChargingSessionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.history);
    if (!raw) return createSeedHistory(nowMs);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : createSeedHistory(nowMs);
  } catch {
    return createSeedHistory(nowMs);
  }
}

export function loadPersistedChecklist(): XiaomiChecklistState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.xiaomiChecklist);
    if (!raw) return DEFAULT_XIAOMI_CHECKLIST;
    return { ...DEFAULT_XIAOMI_CHECKLIST, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_XIAOMI_CHECKLIST;
  }
}
