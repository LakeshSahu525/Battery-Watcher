import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type BatteryChargingStatus,
  type BatterySettings,
  type ChargeSource,
  type EngineState,
  HAPTIC_PATTERNS,
  type HapticPatternId,
  type RawBatteryReading,
  applySettingsChange,
  dismissNotification,
  processBatteryReading,
  snoozeTargetNotification,
} from './logic/batteryCareEngine';
import {
  STORAGE_KEYS,
  type XiaomiChecklistState,
  createInitialEngineState,
  loadPersistedChecklist,
  loadPersistedHistory,
  loadPersistedSettings,
} from './logic/seedData';
import { type NavTab, TopBar } from './components/TopBar';
import { DashboardView, type TelemetrySourceMode } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { CompatibilityView } from './components/CompatibilityView';

interface BrowserBatteryManager extends EventTarget {
  charging: boolean;
  level: number;
}

export default function App() {
  const initialNow = useRef(Date.now()).current;

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [settings, setSettings] = useState<BatterySettings>(() => loadPersistedSettings());
  const [checklist, setChecklist] = useState<XiaomiChecklistState>(() =>
    loadPersistedChecklist(),
  );
  const [engineState, setEngineState] = useState<EngineState>(() => {
    const base = createInitialEngineState(initialNow);
    return {
      ...base,
      history: loadPersistedHistory(initialNow),
    };
  });

  const [telemetryMode, setTelemetryMode] = useState<TelemetrySourceMode>('simulator');
  const [playbackSpeed, setPlaybackSpeed] = useState<0 | 1 | 15>(0);
  const [hapticBanner, setHapticBanner] = useState<string | null>(null);

  const browserBatterySupported =
    typeof navigator !== 'undefined' &&
    'getBattery' in navigator &&
    typeof (navigator as Navigator & { getBattery?: () => Promise<BrowserBatteryManager> })
      .getBattery === 'function';

  const vibrationSupported =
    typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });

  // Persist settings, history, and Xiaomi checklist locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(engineState.history));
    } catch {
      // Ignore storage quota errors
    }
  }, [engineState.history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.xiaomiChecklist, JSON.stringify(checklist));
    } catch {
      // Ignore storage quota errors
    }
  }, [checklist]);

  const fireDeviceAlerts = useCallback(
    (pattern: number[] | null, title: string, body: string, silent: boolean) => {
      if (pattern && vibrationSupported) {
        try {
          navigator.vibrate(pattern);
        } catch {
          // Ignore blocked vibration call
        }
      }
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(title, { body, silent });
        } catch {
          // Ignore browser notification failure
        }
      }
    },
    [vibrationSupported],
  );

  const dispatchReading = useCallback(
    (reading: RawBatteryReading) => {
      setEngineState((prev) => {
        const { nextState, emittedNotifications } = processBatteryReading(
          prev,
          reading,
          settings,
        );
        for (const note of emittedNotifications) {
          fireDeviceAlerts(note.vibratePattern, note.title, note.message, note.silent);
        }
        return nextState;
      });
    },
    [fireDeviceAlerts, settings],
  );

  // Live Browser Battery Status API bridge when selected
  useEffect(() => {
    if (telemetryMode !== 'browser_battery' || !browserBatterySupported) {
      return;
    }

    let cancelled = false;
    let batteryObj: BrowserBatteryManager | null = null;

    const pushFromBrowser = () => {
      if (!batteryObj || cancelled) return;
      const pct = Math.round(batteryObj.level * 100);
      const status: BatteryChargingStatus = batteryObj.charging
        ? pct === 100
          ? 'Full'
          : 'Charging'
        : 'Discharging';
      dispatchReading({
        level: pct,
        scale: 100,
        status,
        chargeSource: batteryObj.charging ? 'AC Fast' : 'Unplugged',
        temperatureC: null, // Browser Battery API does not expose temperature
        voltageMv: null,
        timestampMs: Date.now(),
      });
    };

    (navigator as Navigator & { getBattery: () => Promise<BrowserBatteryManager> })
      .getBattery()
      .then((mgr) => {
        if (cancelled) return;
        batteryObj = mgr;
        pushFromBrowser();
        mgr.addEventListener('levelchange', pushFromBrowser);
        mgr.addEventListener('chargingchange', pushFromBrowser);
      })
      .catch(() => {
        setTelemetryMode('simulator');
      });

    return () => {
      cancelled = true;
      if (batteryObj) {
        batteryObj.removeEventListener('levelchange', pushFromBrowser);
        batteryObj.removeEventListener('chargingchange', pushFromBrowser);
      }
    };
  }, [browserBatterySupported, dispatchReading, telemetryMode]);

  // Simulator auto-playback loop
  useEffect(() => {
    if (telemetryMode !== 'simulator' || playbackSpeed === 0) {
      return;
    }

    const intervalMs = playbackSpeed === 15 ? 700 : 2500;
    const timer = window.setInterval(() => {
      setEngineState((prev) => {
        const cur = prev.battery;
        const delta = cur.isActivelyCharging ? 1 : -1;
        const nextPct = Math.max(5, Math.min(100, cur.percentage + delta));
        const nextTemp =
          cur.temperatureC === null
            ? null
            : cur.isActivelyCharging
              ? Math.min(43, Number((cur.temperatureC + 0.2).toFixed(1)))
              : Math.max(28, Number((cur.temperatureC - 0.1).toFixed(1)));

        const { nextState, emittedNotifications } = processBatteryReading(
          prev,
          {
            level: nextPct,
            scale: 100,
            status: nextPct === 100 && cur.isActivelyCharging ? 'Full' : cur.status,
            chargeSource: cur.chargeSource,
            temperatureC: nextTemp,
            voltageMv: 3650 + nextPct * 5,
            timestampMs: Date.now(),
          },
          settings,
        );

        for (const note of emittedNotifications) {
          fireDeviceAlerts(note.vibratePattern, note.title, note.message, note.silent);
        }
        return nextState;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [fireDeviceAlerts, playbackSpeed, settings, telemetryMode]);

  const handleManualUpdate = (patch: {
    percentage?: number;
    status?: BatteryChargingStatus;
    chargeSource?: ChargeSource;
    temperatureC?: number | null;
  }) => {
    if (telemetryMode !== 'simulator') {
      setTelemetryMode('simulator');
    }
    const cur = engineState.battery;
    const nextPct = patch.percentage ?? cur.percentage;
    const nextStatus = patch.status ?? cur.status;
    const nextSource = patch.chargeSource ?? cur.chargeSource;
    const nextTemp =
      patch.temperatureC !== undefined ? patch.temperatureC : cur.temperatureC;

    dispatchReading({
      level: nextPct,
      scale: 100,
      status: nextStatus,
      chargeSource: nextSource,
      temperatureC: nextTemp,
      voltageMv: 3650 + nextPct * 5,
      timestampMs: Date.now(),
    });
  };

  const handleTogglePlug = () => {
    if (telemetryMode !== 'simulator') {
      setTelemetryMode('simulator');
    }
    const currentlyPlugged = engineState.battery.isPlugged;
    handleManualUpdate({
      chargeSource: currentlyPlugged ? 'Unplugged' : 'AC Fast',
      status: currentlyPlugged ? 'Discharging' : 'Charging',
    });
  };

  const handleUpdateSettings = (nextSettings: BatterySettings) => {
    setSettings(nextSettings);
    setEngineState((prev) => {
      const { nextState, emittedNotifications } = applySettingsChange(
        prev,
        nextSettings,
        Date.now(),
      );
      for (const note of emittedNotifications) {
        fireDeviceAlerts(note.vibratePattern, note.title, note.message, note.silent);
      }
      return nextState;
    });
  };

  const handleTestHaptic = (patternId: HapticPatternId = settings.hapticPattern) => {
    const pattern = HAPTIC_PATTERNS[patternId];
    if (vibrationSupported) {
      try {
        navigator.vibrate(pattern.pattern);
      } catch {
        // Ignore
      }
    }
    setHapticBanner(
      vibrationSupported
        ? `Triggered "${pattern.label}" (${pattern.pattern.join('ms / ')}ms)`
        : `Simulated "${pattern.label}" (${pattern.pattern.join('ms / ')}ms) — hardware vibrate API unavailable on this device`,
    );
    window.setTimeout(() => setHapticBanner(null), 2600);
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
    } catch {
      setNotificationPermission(Notification.permission);
    }
  };

  const handleTopUpTarget = (noteId: string) => {
    const bumpedTarget = Math.min(100, settings.targetThreshold + 10);
    const nextSettings = { ...settings, targetThreshold: bumpedTarget };
    setEngineState((prev) => dismissNotification(prev, noteId));
    handleUpdateSettings(nextSettings);
  };

  return (
    <div className="min-h-screen bg-[#07090E] pb-24 text-slate-100 md:pb-12">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isPlugged={engineState.battery.isPlugged}
        onTogglePlug={handleTogglePlug}
        unreadCount={engineState.notifications.length}
      />

      {hapticBanner ? (
        <div
          role="status"
          aria-live="polite"
          className="mx-auto mt-4 max-w-7xl px-4 sm:px-6"
        >
          <div className="rounded-lg border border-cyan-500/40 bg-cyan-950/30 px-4 py-2.5 text-xs font-medium text-cyan-200">
            {hapticBanner}
          </div>
        </div>
      ) : null}

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {activeTab === 'dashboard' ? (
          <DashboardView
            battery={engineState.battery}
            settings={settings}
            activeSession={engineState.activeSession}
            cycleAlerts={engineState.cycleAlerts}
            notifications={engineState.notifications}
            telemetryMode={telemetryMode}
            browserBatterySupported={browserBatterySupported}
            playbackSpeed={playbackSpeed}
            notificationPermission={notificationPermission}
            onSetTelemetryMode={setTelemetryMode}
            onSetPlaybackSpeed={setPlaybackSpeed}
            onManualUpdate={handleManualUpdate}
            onDismissNotification={(id) =>
              setEngineState((prev) => dismissNotification(prev, id))
            }
            onSnoozeNotification={(id) =>
              setEngineState((prev) => snoozeTargetNotification(prev, id, Date.now()))
            }
            onTopUpTarget={handleTopUpTarget}
            onOpenSettings={() => setActiveTab('settings')}
            onOpenCompatibility={() => setActiveTab('compatibility')}
            onRequestBrowserNotifications={handleRequestNotifications}
            onTriggerTestHaptic={() => handleTestHaptic(settings.hapticPattern)}
          />
        ) : null}

        {activeTab === 'history' ? (
          <HistoryView
            history={engineState.history}
            historyEnabled={settings.historyEnabled}
            onToggleHistoryEnabled={(enabled) =>
              handleUpdateSettings({ ...settings, historyEnabled: enabled })
            }
            onClearHistory={() =>
              setEngineState((prev) => ({ ...prev, history: [] }))
            }
          />
        ) : null}

        {activeTab === 'settings' ? (
          <SettingsView
            settings={settings}
            notificationPermission={notificationPermission}
            onUpdateSettings={handleUpdateSettings}
            onTestHaptic={handleTestHaptic}
            onRequestNotifications={handleRequestNotifications}
            onOpenCompatibility={() => setActiveTab('compatibility')}
          />
        ) : null}

        {activeTab === 'compatibility' ? (
          <CompatibilityView
            notificationPermission={notificationPermission}
            vibrationSupported={vibrationSupported}
            browserBatterySupported={browserBatterySupported}
            checklist={checklist}
            onToggleChecklistItem={(key) =>
              setChecklist((prev) => ({ ...prev, [key]: !prev[key] }))
            }
            onRequestNotifications={handleRequestNotifications}
          />
        ) : null}
      </main>
    </div>
  );
}
