import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  type EngineState,
  type RawBatteryReading,
  applySettingsChange,
  calculateBatteryPercentage,
  processBatteryReading,
  snoozeTargetNotification,
  summarizeHistory,
  validateSettings,
} from './batteryCareEngine';

function makeInitialState(overrides?: Partial<EngineState>): EngineState {
  return {
    battery: {
      percentage: 62,
      status: 'Discharging',
      chargeSource: 'Unplugged',
      temperatureC: 31.5,
      voltageMv: 3920,
      isPlugged: false,
      isActivelyCharging: false,
      timestampMs: 1_000_000,
    },
    cycleAlerts: {
      lowReminderDelivered: false,
      criticalReminderDelivered: false,
    },
    activeSession: null,
    notifications: [],
    history: [],
    ...overrides,
  };
}

function reading(
  level: number,
  partial?: Partial<RawBatteryReading>,
): RawBatteryReading {
  return {
    level,
    scale: 100,
    status: 'Discharging',
    chargeSource: 'Unplugged',
    temperatureC: 32,
    voltageMv: 3900,
    timestampMs: 1_001_000,
    ...partial,
  };
}

test('calculates percentage using system-provided level and scale', () => {
  assert.equal(calculateBatteryPercentage(40, 50), 80);
  assert.equal(calculateBatteryPercentage(195, 255), 76);
  assert.equal(calculateBatteryPercentage(10, 0), 0);
});

test('low-battery reminder triggers below 40%, avoids repeats, handles 30% critical, and uses hysteresis reset', () => {
  let state = makeInitialState();

  // 41% -> 40% (exact threshold is NOT below 40%)
  let res = processBatteryReading(state, reading(40, { timestampMs: 2_000 }), DEFAULT_SETTINGS);
  assert.equal(res.emittedNotifications.length, 0);
  state = res.nextState;

  // 40% -> 39% triggers normal reminder once
  res = processBatteryReading(state, reading(39, { timestampMs: 3_000 }), DEFAULT_SETTINGS);
  assert.equal(res.emittedNotifications.length, 1);
  assert.match(res.emittedNotifications[0].message, /below 40%/);
  state = res.nextState;

  // Drop to 35% -> no repeat
  res = processBatteryReading(state, reading(35, { timestampMs: 4_000 }), DEFAULT_SETTINGS);
  assert.equal(res.emittedNotifications.length, 0);
  state = res.nextState;

  // Drop to 30% -> optional critical reminder triggers once
  res = processBatteryReading(state, reading(30, { timestampMs: 5_000 }), DEFAULT_SETTINGS);
  assert.equal(res.emittedNotifications.length, 1);
  assert.match(res.emittedNotifications[0].message, /at or below 30%/);
  state = res.nextState;

  // Minor rebound to 41% while unplugged does NOT prematurely reset hysteresis
  res = processBatteryReading(state, reading(41, { timestampMs: 6_000 }), DEFAULT_SETTINGS);
  state = res.nextState;
  res = processBatteryReading(state, reading(39, { timestampMs: 7_000 }), DEFAULT_SETTINGS);
  assert.equal(res.emittedNotifications.length, 0);
  state = res.nextState;

  // Recharging to 45% resets low-battery cycle and auto-dismisses low-battery notification
  res = processBatteryReading(
    state,
    reading(45, { status: 'Charging', chargeSource: 'AC Fast', timestampMs: 8_000 }),
    DEFAULT_SETTINGS,
  );
  state = res.nextState;
  assert.equal(state.cycleAlerts.lowReminderDelivered, false);
  assert.equal(
    state.notifications.some((n) => n.category === 'low_battery'),
    false,
  );

  // Later discharge below 40% fires again
  res = processBatteryReading(state, reading(38, { timestampMs: 9_000 }), DEFAULT_SETTINGS);
  assert.equal(res.emittedNotifications.length, 1);
});

test('charging session triggers 80% target once per session, ignores 79-80 fluctuation, and handles 85% start', () => {
  let state = makeInitialState();

  // Start charging at 78%
  let res = processBatteryReading(
    state,
    reading(78, { status: 'Charging', chargeSource: 'AC Fast', timestampMs: 10_000 }),
    DEFAULT_SETTINGS,
  );
  assert.equal(res.emittedNotifications.length, 0);
  state = res.nextState;
  assert.ok(state.activeSession);

  // Reach 80% -> notifies + vibrates once
  res = processBatteryReading(
    state,
    reading(80, { status: 'Charging', chargeSource: 'AC Fast', timestampMs: 20_000 }),
    DEFAULT_SETTINGS,
  );
  assert.equal(res.emittedNotifications.length, 1);
  assert.equal(res.emittedNotifications[0].category, 'charging');
  assert.deepEqual(res.emittedNotifications[0].vibratePattern, [120, 90, 180]);
  state = res.nextState;

  // Fluctuate 79 -> 80 -> 82 -> no duplicate notification
  for (const pct of [79, 80, 82]) {
    res = processBatteryReading(
      state,
      reading(pct, { status: 'Charging', chargeSource: 'AC Fast', timestampMs: 30_000 + pct }),
      DEFAULT_SETTINGS,
    );
    assert.equal(res.emittedNotifications.length, 0);
    state = res.nextState;
  }

  // Unplug -> saves history and auto-dismisses target notification
  res = processBatteryReading(
    state,
    reading(82, { status: 'Discharging', chargeSource: 'Unplugged', timestampMs: 40_000 }),
    DEFAULT_SETTINGS,
  );
  state = res.nextState;
  assert.equal(state.activeSession, null);
  assert.equal(state.notifications.length, 0);
  assert.equal(state.history.length, 1);
  assert.equal(state.history[0].targetReached, true);

  // New session starting at 85% -> fires target reminder once
  res = processBatteryReading(
    state,
    reading(85, { status: 'Charging', chargeSource: 'USB', timestampMs: 50_000 }),
    DEFAULT_SETTINGS,
  );
  assert.equal(res.emittedNotifications.length, 1);
});

test('connected charger in Not charging state does not fake active charging or split brief pauses', () => {
  let state = makeInitialState();

  // Plugged in but Not charging (e.g. cold/USB handshake) -> no active session yet
  let res = processBatteryReading(
    state,
    reading(50, { status: 'Not charging', chargeSource: 'USB', timestampMs: 10_000 }),
    DEFAULT_SETTINGS,
  );
  assert.equal(res.nextState.battery.isActivelyCharging, false);
  assert.equal(res.nextState.activeSession, null);

  // Active charging starts
  res = processBatteryReading(
    res.nextState,
    reading(50, { status: 'Charging', chargeSource: 'AC Fast', timestampMs: 20_000 }),
    DEFAULT_SETTINGS,
  );
  state = res.nextState;
  assert.ok(state.activeSession);

  // Brief 10s pause while still plugged in stays in the same session
  res = processBatteryReading(
    state,
    reading(52, { status: 'Not charging', chargeSource: 'AC Fast', timestampMs: 30_000 }),
    DEFAULT_SETTINGS,
  );
  assert.ok(res.nextState.activeSession);
  assert.equal(res.nextState.history.length, 0);
});

test('temperature warning fires once at threshold, handles Unavailable, and re-arms only after 3C drop', () => {
  let state = makeInitialState();

  // Unavailable temperature produces null cleanly
  let res = processBatteryReading(
    state,
    reading(50, { status: 'Charging', chargeSource: 'Wireless', temperatureC: null, timestampMs: 10_000 }),
    DEFAULT_SETTINGS,
  );
  assert.equal(res.nextState.battery.temperatureC, null);
  assert.equal(res.emittedNotifications.length, 0);
  state = res.nextState;

  // Crosses 40C while charging -> fires warning
  res = processBatteryReading(
    state,
    reading(55, { status: 'Charging', chargeSource: 'Wireless', temperatureC: 40.5, timestampMs: 20_000 }),
    DEFAULT_SETTINGS,
  );
  assert.equal(res.emittedNotifications.length, 1);
  assert.equal(res.emittedNotifications[0].category, 'temperature');
  state = res.nextState;

  // Drops to 38.5C (within 3C hysteresis) and rises to 41C -> no repeat
  res = processBatteryReading(
    state,
    reading(58, { status: 'Charging', chargeSource: 'Wireless', temperatureC: 38.5, timestampMs: 30_000 }),
    DEFAULT_SETTINGS,
  );
  res = processBatteryReading(
    res.nextState,
    reading(60, { status: 'Charging', chargeSource: 'Wireless', temperatureC: 41.0, timestampMs: 40_000 }),
    DEFAULT_SETTINGS,
  );
  assert.equal(res.emittedNotifications.length, 0);
  state = res.nextState;

  // Drops to 36.8C (below 40 - 3 = 37C) and rises again -> re-arms and fires
  res = processBatteryReading(
    state,
    reading(62, { status: 'Charging', chargeSource: 'Wireless', temperatureC: 36.8, timestampMs: 50_000 }),
    DEFAULT_SETTINGS,
  );
  res = processBatteryReading(
    res.nextState,
    reading(64, { status: 'Charging', chargeSource: 'Wireless', temperatureC: 40.2, timestampMs: 60_000 }),
    DEFAULT_SETTINGS,
  );
  assert.equal(res.emittedNotifications.length, 1);
});

test('mid-session target increase re-arms notification and snooze re-triggers after 15m', () => {
  let state = makeInitialState();
  let res = processBatteryReading(
    state,
    reading(80, { status: 'Charging', chargeSource: 'AC Fast', timestampMs: 10_000 }),
    DEFAULT_SETTINGS,
  );
  state = res.nextState;
  assert.equal(res.emittedNotifications.length, 1);

  // Snooze the notification
  const noteId = res.emittedNotifications[0].id;
  state = snoozeTargetNotification(state, noteId, 10_000);
  assert.equal(state.notifications.length, 0);

  // Before 15m -> stays snoozed
  res = processBatteryReading(
    state,
    reading(81, { status: 'Charging', chargeSource: 'AC Fast', timestampMs: 100_000 }),
    DEFAULT_SETTINGS,
  );
  assert.equal(res.emittedNotifications.length, 0);
  state = res.nextState;

  // After 15m -> fires again
  res = processBatteryReading(
    state,
    reading(82, { status: 'Charging', chargeSource: 'AC Fast', timestampMs: 10_000 + 15 * 60_000 }),
    DEFAULT_SETTINGS,
  );
  assert.equal(res.emittedNotifications.length, 1);
  state = res.nextState;

  // Raise target to 90% mid-session -> re-arms until 90%
  const raised = { ...DEFAULT_SETTINGS, targetThreshold: 90 };
  const afterRaise = applySettingsChange(state, raised, 2_000_000);
  assert.equal(afterRaise.emittedNotifications.length, 0);
  assert.equal(afterRaise.nextState.activeSession?.targetNotified, false);
});

test('validates thresholds and summarizes history accurately', () => {
  assert.equal(validateSettings(DEFAULT_SETTINGS).valid, true);
  assert.equal(
    validateSettings({ ...DEFAULT_SETTINGS, targetThreshold: 40, reminderThreshold: 40 }).valid,
    false,
  );
  assert.equal(
    validateSettings({ ...DEFAULT_SETTINGS, criticalThreshold: 42, reminderThreshold: 40 }).valid,
    false,
  );

  const summary = summarizeHistory([
    {
      id: '1',
      startTimeMs: 0,
      endTimeMs: 30 * 60_000,
      startPercentage: 38,
      endPercentage: 80,
      chargeSource: 'AC Fast',
      targetThresholdAtEnd: 80,
      targetReached: true,
      maxTemperatureC: 37.4,
    },
    {
      id: '2',
      startTimeMs: 0,
      endTimeMs: 50 * 60_000,
      startPercentage: 25,
      endPercentage: 92,
      chargeSource: 'Wireless',
      targetThresholdAtEnd: 80,
      targetReached: true,
      maxTemperatureC: 41.2,
    },
  ]);
  assert.equal(summary.totalSessions, 2);
  assert.equal(summary.targetHitRatePct, 100);
  assert.equal(summary.averageDurationMin, 40);
  assert.equal(summary.peakTemperatureC, 41.2);
});

test('keeps active session open on Full while plugged and omits top_up_10 at 100%', () => {
  let state = makeInitialState();

  let res = processBatteryReading(
    state,
    reading(98, { status: 'Charging', chargeSource: 'AC Fast', timestampMs: 10_000 }),
    { ...DEFAULT_SETTINGS, targetThreshold: 100 },
  );
  state = res.nextState;
  assert.ok(state.activeSession);

  res = processBatteryReading(
    state,
    reading(100, { status: 'Charging', chargeSource: 'AC Fast', timestampMs: 20_000 }),
    { ...DEFAULT_SETTINGS, targetThreshold: 100 },
  );
  assert.equal(res.emittedNotifications.length, 1);
  assert.equal(res.emittedNotifications[0].actions.includes('top_up_10'), false);
  state = res.nextState;

  // Transition to Full while still plugged does not close session prematurely
  res = processBatteryReading(
    state,
    reading(100, { status: 'Full', chargeSource: 'AC Fast', timestampMs: 30_000 }),
    { ...DEFAULT_SETTINGS, targetThreshold: 100 },
  );
  assert.ok(res.nextState.activeSession);
  assert.equal(res.nextState.history.length, 0);

  // Unplugging closes the session once
  res = processBatteryReading(
    res.nextState,
    reading(100, { status: 'Discharging', chargeSource: 'Unplugged', timestampMs: 40_000 }),
    { ...DEFAULT_SETTINGS, targetThreshold: 100 },
  );
  assert.equal(res.nextState.activeSession, null);
  assert.equal(res.nextState.history.length, 1);
});

