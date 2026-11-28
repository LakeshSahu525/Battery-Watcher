# Native Android Battery Care Assistant

## Development Plan and Implementation Specification

**Project type:** Existing native Android application\
**Primary language:** Kotlin\
**Platform:** Android\
**UI:** Preserve the existing project UI framework (Jetpack Compose if
already used; otherwise retain XML layouts unless migration is
justified)\
**Primary purpose:** Reliable battery-level and charging reminders with
minimal resource consumption

------------------------------------------------------------------------

## 1. Project Objective

Implement a lightweight native Android application that helps the user
maintain preferred charging habits after replacing their phone battery.

The app must monitor battery percentage and charging state, remind the
user when to charge, and alert the user when the preferred charging
target is reached.

Priorities:

-   Reliable battery-event monitoring
-   Timely, non-duplicated notifications
-   Configurable thresholds
-   Vibration at the charging target
-   Minimal RAM, CPU, and battery consumption
-   Stability across Android versions
-   Compatibility guidance for Xiaomi MIUI/HyperOS
-   Simple, modern, futuristic user interface
-   No unnecessary permissions, services, dependencies, or network
    access

This is a **battery-care reminder**, not a battery repair, battery
health certification, or automatic charge-control application.

Do not claim that the app improves battery health directly, repairs
degradation, or physically stops charging unless a supported
system-level capability is actually implemented and verified.

## 2. Default Charging Preferences

Provide these initial settings, all configurable by the user:

  ------------------------------------------------------------------------
  Setting                                    Default Behavior
  --------------------- ---------------------------- ---------------------
  Charge reminder                                40% Remind when battery
  threshold                                          falls below 40% while
                                                     not charging

  Preferred minimum                              30% Optional critical-low
  level                                              reminder at 30% or
                                                     below

  Charging target                                80% Notify and vibrate
                                                     when charging reaches
                                                     80%

  Temperature warning                           40°C Optional warning when
                                                     battery temperature
                                                     reaches the
                                                     configured threshold

  Charging history        Optional / user-controlled Store session
                                                     summaries locally
                                                     only when enabled
  ------------------------------------------------------------------------

The 30% preference should not generate repeated alerts every time the
battery drops by another percentage point. Treat it as a separate
optional critical reminder, distinct from the normal 40% reminder.

## 3. Battery Monitoring

Use native Android battery APIs, including:

-   `BatteryManager`
-   `Intent.ACTION_BATTERY_CHANGED`
-   `Intent.ACTION_POWER_CONNECTED`
-   `Intent.ACTION_POWER_DISCONNECTED`
-   Battery charging status and temperature extras

Read battery level and scale correctly. Calculate percentage using the
system-provided level and scale rather than assuming a fixed scale.

Represent battery state clearly:

-   Charging
-   Discharging
-   Full
-   Not charging
-   Unknown

Do not treat a connected charger as proof that the battery is actively
charging.

Use event-driven monitoring wherever possible. Avoid polling battery
percentage every second or running a continuously active timer without a
clear need.

The app must initialize its current battery state when launched, even if
the battery level has not changed since the last launch.

Use a dynamically registered receiver for battery state where
appropriate. Register and unregister receivers correctly, and avoid
duplicate registrations or leaks.

## 4. Low-Battery Reminder

### Normal reminder

When battery percentage falls below the configured 40% threshold and the
phone is not charging, issue a notification.

Suggested notification:

> Battery is below 40%. Consider charging your phone.

Trigger requirements:

-   Battery is below the configured threshold
-   Device is not charging
-   Reminder has not already been issued in the current discharge cycle

### Optional critical-low reminder

Provide a separate optional reminder at 30% or below.

Suggested notification:

> Battery is at or below 30%. Consider charging soon.

Avoid duplicating the Android system's low-battery warning. Allow the
user to disable this reminder.

### Discharge-cycle state

Implement a simple state machine:

1.  Battery falls from 41% to 39%: issue the normal reminder once.
2.  Battery falls to 35%: do not repeat the normal reminder.
3.  Battery reaches 30%: issue the optional critical reminder if
    enabled.
4.  Battery is charged above the normal reminder threshold: reset the
    normal reminder state.
5.  A later discharge below the threshold may issue a new reminder.

If the user changes thresholds while the app is running, apply the new
settings without requiring a restart.

## 5. Charging Session and 80% Target

A charging session begins when the battery transitions from not charging
to charging.

At the beginning of a session:

-   Record the starting battery percentage and start time if history is
    enabled
-   Reset the 80% notification state for the new session
-   Monitor charging state and percentage through system events

When battery percentage reaches or exceeds the configured target while
actively charging:

-   Issue a notification
-   Vibrate if enabled and permitted
-   Mark the target reminder as delivered for this session

Suggested notification:

> Battery reached 80%. Unplug your charger to follow your charging
> limit.

A charging session ends when charging stops or the charger is
disconnected.

At the end of a session:

-   Save the session summary only if history is enabled
-   Reset session-specific notification flags
-   Stop unnecessary monitoring

### Prevent repeated 80% alerts

The target reminder must be session-based, not simply percentage-based.

If the battery fluctuates around 79--80%, do not repeatedly notify or
vibrate.

The target notification should occur only once per charging session,
unless the user explicitly chooses a different repeat policy.

If charging begins at 85%, the app should issue the target reminder once
after it detects the active charging state.

## 6. Important Charge-Control Limitation

The app may detect that the battery has reached 80%, notify the user,
and vibrate.

Ordinary third-party Android apps generally cannot physically disconnect
the charger or stop charging at 80%. Do not claim automatic charge
cutoff unless the device provides a documented, supported mechanism and
the implementation is verified.

If the device has a supported system charging limit or
battery-protection feature, the app may provide guidance to enable it.
Do not use root access, hidden APIs, undocumented system modifications,
or unsafe hardware control.

## 7. Notification System

Create separate notification channels for:

1.  Charging reminders
2.  Low-battery warnings
3.  Temperature warnings

Notifications must be concise, useful, and actionable.

The 80% notification should:

-   Show current battery percentage
-   State that the configured target has been reached
-   Include vibration when enabled
-   Provide an action to open the app
-   Avoid duplicate alerts during the same charging session

The 40% notification should:

-   Show current battery percentage
-   Remind the user to charge
-   Avoid repeated alerts during the same discharge cycle

Handle notification permission according to the Android version.

On Android 13 and later, request `POST_NOTIFICATIONS` when required. If
permission is denied, explain that reminders may not appear and provide
a shortcut to notification settings.

Check notification-channel importance and user settings. Do not assume
notifications or vibration are enabled.

## 8. Vibration

Vibrate when the charging target is reached, if the user has enabled
vibration.

Requirements:

-   Use supported Android vibration APIs
-   Use a short, recognizable vibration pattern
-   Respect device vibration capability and system settings
-   Respect notification-channel settings
-   Do not vibrate repeatedly while the battery remains above the target
-   Continue to show the notification if vibration is unavailable

Use `VibratorManager` or the appropriate API for the Android version,
with compatibility handling where necessary.

## 9. Temperature Monitoring and Warning

Read battery temperature from system battery information when available.

Convert the system-reported temperature correctly to Celsius.

Display the current battery temperature when available. If unavailable,
show **Unavailable** rather than inventing a value.

Provide a configurable warning threshold, defaulting to 40°C.

This is a user-selected warning threshold, not a universal battery
safety limit or medical/engineering guarantee.

When the threshold is reached while charging:

-   Issue one warning
-   Avoid repeated alerts while temperature remains high
-   Re-arm the warning only after temperature falls sufficiently below
    the threshold, or after a new charging session

Suggested notification:

> Your phone is getting warm while charging. Consider disconnecting the
> charger and letting it cool.

Do not use a high-frequency timer solely to monitor temperature. Use
battery events or another low-overhead strategy, and document any
limitations in how quickly temperature changes are detected.

## 10. User Interface

Create a clean, modern, futuristic battery-care interface.

Use a dark theme by default, with restrained colors and clear contrast.

Avoid:

-   Excessive animation
-   Bright blue selected-state effects
-   Confusing settings layouts
-   Unnecessary decorative elements
-   Excessive battery statistics
-   UI elements that imply unsupported automatic charge control

### Main dashboard

Display:

-   Current battery percentage
-   Charging / discharging / full state
-   Battery temperature if available
-   Configured charge reminder threshold
-   Configured charging target
-   Current charging session status
-   Notification permission status
-   Monitoring status

Use a clear battery visualization.

The dashboard should make it immediately obvious whether the user should
charge, continue using the phone, or unplug the charger.

### Settings

Include:

-   Charge reminder threshold
-   Charging target percentage
-   Optional critical-low reminder
-   Critical-low threshold
-   Vibration enable/disable
-   Temperature warning enable/disable
-   Temperature warning threshold
-   Charging history enable/disable
-   Notification permission status
-   Battery optimization status
-   Xiaomi background execution guidance

Use nested settings navigation where appropriate. Each settings page
should clearly identify its parent setting.

Validate values and prevent nonsensical configurations. For example, the
charging target must be greater than the low-battery threshold, and all
percentage settings must remain within 1--100%.

## 11. Background Reliability

The app must continue to provide reminders when the user leaves the app,
subject to Android and manufacturer restrictions.

Prefer system battery broadcasts and event-driven mechanisms.

Do not use a permanent foreground service merely to monitor battery
percentage unless the implementation demonstrates that it is necessary
and compliant with Android's foreground-service requirements.

Handle:

-   App process termination
-   Device reboot
-   Battery changes while the app is not open
-   Battery Saver mode
-   Notification permission denial
-   Battery optimization restrictions
-   Xiaomi background restrictions

Persist only the minimal state required to prevent duplicate alerts and
restore monitoring.

Be honest about Android limitations:

-   Force-stopping the app can prevent background events until the user
    launches it again.
-   Manufacturer battery management may delay or block background work.
-   The app cannot guarantee reminders if the operating system or user
    disables notifications or restricts execution.

Do not claim guaranteed background monitoring after force-stop.

## 12. Xiaomi MIUI / HyperOS Compatibility

Provide an optional setup guide for Xiaomi devices.

Explain how to check, where available:

-   Autostart permission
-   Background activity permission
-   Battery usage set to unrestricted or an equivalent option
-   Notification permission and channel settings
-   Recent-app locking, if needed on that device

Settings names and paths vary by MIUI/HyperOS version. Do not hardcode a
path as universal.

Show the user a status message when relevant restrictions may affect
reliability.

Do not request root access or use undocumented Xiaomi APIs.

## 13. Charging History

Provide optional, local-only charging history.

When enabled, record:

-   Charging session start time
-   Charging session end time
-   Starting battery percentage
-   Ending battery percentage
-   Whether the charging target was reached
-   Maximum observed battery temperature, if available

Do not upload history to a server.

Allow the user to clear history.

If history is disabled, do not retain unnecessary session records. Avoid
excessive database writes; persist session summaries rather than every
battery event.

## 14. Architecture

Use a clean, maintainable native Android architecture without
overengineering.

Suggested components:

-   `MainActivity`
-   `BatteryRepository`
-   `BatteryState`
-   `BatteryMonitor`
-   `ChargingSessionManager`
-   `ReminderManager`
-   `BatteryNotificationManager`
-   `SettingsRepository`
-   `BatteryCareViewModel`
-   Dashboard UI
-   Settings UI

Use the existing project's architecture and naming conventions where
reasonable.

Use `StateFlow` or an equivalent observable state mechanism for battery
state.

Use DataStore or the project's existing persistence mechanism for
preferences.

Keep battery monitoring and notification logic separate from UI code.

Avoid unnecessary layers, libraries, or abstractions.

## 15. Permissions and Privacy

Request only permissions that are genuinely required.

Potential permissions:

-   `POST_NOTIFICATIONS`
-   `VIBRATE`
-   `RECEIVE_BOOT_COMPLETED` only if needed to restore appropriate
    monitoring
-   Foreground-service permissions only if a justified foreground
    service is implemented

Do not request:

-   Location
-   Contacts
-   SMS
-   Camera
-   Microphone
-   Internet access unless a specific feature requires it

Do not request exact-alarm permission for ordinary battery reminders.

The app should work offline.

All charging data should remain on the device unless the user explicitly
requests a future export feature.

## 16. Performance and Resource Requirements

Keep the app lightweight.

Requirements:

-   Minimal RAM usage
-   No continuous CPU polling
-   No unnecessary network access
-   No excessive database writes
-   No unnecessary foreground service
-   No memory leaks
-   No duplicate receivers
-   No duplicate notifications
-   No unnecessary wake locks
-   No excessive UI recomposition

Use efficient state updates.

Do not introduce large libraries for basic battery monitoring, settings,
or notifications.

## 17. Testing Requirements

### Low-battery reminders

Test:

-   Battery falls from 41% to 40%
-   Battery falls from 40% to 39%
-   Battery falls below 30%
-   Battery is charged above 40% and later falls below 40% again
-   Threshold is changed while the app is running
-   Device is already below the threshold when the app is launched

### Charging target

Test:

-   Charging begins at 25%
-   Charging begins at 79%
-   Charging reaches 80%
-   Charging remains at 80%
-   Charging fluctuates around 79--80%
-   Charging rises above 80%
-   Charger is disconnected and reconnected
-   Charging begins at 85%
-   Charging target is changed during a session

### Background behavior

Test:

-   App is open
-   App is in background
-   App process is killed
-   Phone is rebooted
-   Battery Saver is enabled
-   Notifications are disabled
-   Battery optimization is enabled
-   Battery optimization is disabled
-   Xiaomi background restrictions are applied
-   App is force-stopped

### Temperature

Test:

-   Temperature is available
-   Temperature is unavailable
-   Temperature crosses the warning threshold
-   Temperature remains above the threshold
-   Temperature falls and later rises again
-   Temperature warning is disabled

### Stability

Verify:

-   No duplicate notifications
-   No duplicate vibration
-   No crashes
-   No receiver leaks
-   No excessive background activity
-   No unexpected battery drain
-   No incorrect charging-state assumptions

## 18. Implementation and Delivery Workflow

Before modifying the project:

1.  Inspect the existing project structure.
2.  Identify Android SDK, Kotlin, Gradle, and UI framework versions.
3.  Review existing architecture and conventions.
4.  Identify any existing battery-related features.
5.  Preserve unrelated functionality.

Then:

1.  Implement battery-state reading.
2.  Implement the reminder state machine.
3.  Implement charging-session tracking.
4.  Implement notifications and vibration.
5.  Implement settings persistence.
6.  Implement the dashboard and settings UI.
7.  Implement optional temperature warnings.
8.  Implement optional local charging history.
9.  Add Xiaomi compatibility guidance.
10. Build the application.
11. Resolve compilation errors.
12. Run available tests.
13. Review background execution behavior.
14. Review resource consumption.
15. Verify notification and permission behavior.

Do not stop after creating a mockup or compiling the UI.

## 19. Final Report

When implementation is complete, provide:

-   Summary of implemented features
-   List of modified and created files
-   Build result
-   Tests performed and their results
-   Known limitations
-   Android version compatibility
-   Xiaomi/MIUI/HyperOS limitations
-   Any feature that could not be verified
-   Suggestions for further improvements

Do not claim that a feature works unless it has been implemented and
verified.

The final result must be a working native Android application integrated
into the existing project.

Prioritize reliability, simplicity, and low resource consumption over
unnecessary features.
