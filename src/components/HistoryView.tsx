import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import {
  type ChargingSessionRecord,
  summarizeHistory,
} from '../logic/batteryCareEngine';

interface HistoryViewProps {
  history: ChargingSessionRecord[];
  historyEnabled: boolean;
  onToggleHistoryEnabled: (enabled: boolean) => void;
  onClearHistory: () => void;
}

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDuration(startMs: number, endMs: number): string {
  const mins = Math.max(1, Math.round((endMs - startMs) / 60_000));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m`;
}

export function HistoryView({
  history,
  historyEnabled,
  onToggleHistoryEnabled,
  onClearHistory,
}: HistoryViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const summary = summarizeHistory(history);

  const exportFile = (format: 'json' | 'csv') => {
    const content =
      format === 'json'
        ? JSON.stringify(history, null, 2)
        : [
            'id,start_iso,end_iso,start_pct,end_pct,charge_source,target_pct,target_reached,max_temp_c',
            ...history.map((h) =>
              [
                h.id,
                new Date(h.startTimeMs).toISOString(),
                new Date(h.endTimeMs).toISOString(),
                h.startPercentage,
                h.endPercentage,
                h.chargeSource,
                h.targetThresholdAtEnd,
                h.targetReached,
                h.maxTemperatureC ?? '',
              ].join(','),
            ),
          ].join('\n');

    const blob = new Blob([content], {
      type: format === 'json' ? 'application/json' : 'text/csv',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `voltguard-charging-history.${format}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-[#10141D] p-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-lg font-semibold text-slate-100">
            Local Charging History
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Session summaries are stored strictly on-device. No telemetry leaves your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onToggleHistoryEnabled(!historyEnabled)}
            className={`min-h-[40px] rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
              historyEnabled
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-slate-700 bg-[#0B0E16] text-slate-300'
            }`}
          >
            {historyEnabled ? 'Logging: Enabled' : 'Logging: Paused'}
          </button>

          {history.length > 0 ? (
            <>
              <button
                type="button"
                onClick={() => exportFile('csv')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B0E16] px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-600"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => exportFile('json')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B0E16] px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-600"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export JSON
              </button>

              {confirmClear ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearHistory();
                      setConfirmClear(false);
                    }}
                    className="min-h-[40px] rounded-lg border border-rose-500/50 bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-200"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-[40px] rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear History
                </button>
              )}
            </>
          ) : null}
        </div>
      </div>

      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#10141D] p-4">
          <div className="text-xs text-slate-400">Target Hit Rate</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-semibold text-slate-100">
            {summary.totalSessions > 0 ? `${summary.targetHitRatePct}%` : '—'}
          </div>
          <div className="mt-0.5 text-xs text-slate-400">
            {summary.targetHitCount} of {summary.totalSessions} sessions
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#10141D] p-4">
          <div className="text-xs text-slate-400">Sessions Logged</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-semibold text-slate-100">
            {summary.totalSessions}
          </div>
          <div className="mt-0.5 text-xs text-slate-400">Completed cycles</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#10141D] p-4">
          <div className="text-xs text-slate-400">Average Duration</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-semibold text-slate-100">
            {summary.totalSessions > 0 ? `${summary.averageDurationMin} min` : '—'}
          </div>
          <div className="mt-0.5 text-xs text-slate-400">Plug-in to unplug</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#10141D] p-4">
          <div className="text-xs text-slate-400">Peak Observed Temp</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-semibold text-slate-100">
            {summary.peakTemperatureC !== null
              ? `${summary.peakTemperatureC.toFixed(1)}°C`
              : 'Unavailable'}
          </div>
          <div className="mt-0.5 text-xs text-slate-400">Across recorded sessions</div>
        </div>
      </div>

      {/* Session Log */}
      <section
        aria-label="Charging session records"
        className="rounded-xl border border-slate-800 bg-[#10141D]"
      >
        {history.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-200">
              No charging sessions recorded yet
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {historyEnabled
                ? 'Plug in and unplug the charger on the Dashboard to record a completed charging session.'
                : 'Enable local history logging above to save session summaries when charging finishes.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs text-slate-400">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Session Window</th>
                  <th className="px-5 py-3.5 font-medium">Charge Range</th>
                  <th className="px-5 py-3.5 font-medium">Duration</th>
                  <th className="px-5 py-3.5 font-medium">Source</th>
                  <th className="px-5 py-3.5 font-medium">Target</th>
                  <th className="px-5 py-3.5 font-medium">Peak Temp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {history.map((session) => (
                  <tr key={session.id} className="hover:bg-slate-800/30">
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono-tabular text-xs text-slate-300">
                      {formatDateTime(session.startTimeMs)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono-tabular font-medium text-slate-100">
                      {session.startPercentage}% → {session.endPercentage}%
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono-tabular text-slate-300">
                      {formatDuration(session.startTimeMs, session.endTimeMs)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-300">
                      {session.chargeSource}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs font-medium">
                      {session.targetReached ? (
                        <span className="text-emerald-400">
                          Reached ({session.targetThresholdAtEnd}%)
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          Stopped below {session.targetThresholdAtEnd}%
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono-tabular text-xs">
                      {session.maxTemperatureC !== null ? (
                        <span
                          className={
                            session.maxTemperatureC >= 40
                              ? 'text-amber-400'
                              : 'text-slate-300'
                          }
                        >
                          {session.maxTemperatureC.toFixed(1)}°C
                        </span>
                      ) : (
                        <span className="text-slate-500">Unavailable</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
