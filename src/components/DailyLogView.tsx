import React, { useState, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { formatMinutes, formatHours } from '../utils/calculator';
import {
  CalendarDays,
  Plus,
  Trash2,
  Download,
  Upload,
  RotateCcw,
  Clock,
  Sparkles,
  BookOpen,
  Search,
  CheckCircle,
} from 'lucide-react';

export const DailyLogView: React.FC = () => {
  const {
    sessions,
    deleteStudySession,
    setIsManualLogModalOpen,
    todayLoggedMinutes,
    exportDataJson,
    importDataJson,
    resetToSampleData,
    itAuditSession,
  } = useApp();
  const isPrivacyScrubbed = Boolean(itAuditSession?.isActive);

  const [searchQuery, setSearchQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Compute statistics
  const totalMinutesAllTime = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const totalSessionsCount = sessions.length;
  const avgSessionMinutes = totalSessionsCount > 0
    ? Math.round(totalMinutesAllTime / totalSessionsCount)
    : 0;

  // Filter sessions
  const filteredSessions = sessions.filter((s) => {
    return (
      s.courseName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.notes && s.notes.toLowerCase().includes(searchQuery.toLowerCase())) ||
      s.mode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.timestamp.slice(0, 10).includes(searchQuery)
    );
  });

  // Handle Export Download
  const handleExport = () => {
    const jsonStr = exportDataJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `studyquest-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Handle Import File
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        importDataJson(content);
      }
    };
    reader.readAsText(file);
    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Stats Strip */}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--sq-text)] font-display">
              Daily Study Logs &amp; History
            </h2>
            <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] mt-1">
              Complete archive of your focused study sessions, credit milestones, and daily tracking.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setIsManualLogModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-lg shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Log Offline Study</span>
            </button>
          </div>
        </div>

        {/* 4 Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-6 pt-5 border-t border-[var(--sq-border)]">
          <div className="p-3.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
            <div className="text-xs text-[var(--sq-text-muted)]">All-Time Studied</div>
            <div className="text-xl font-bold text-[var(--sq-text)] mt-0.5 tabular-nums font-display">
              {formatHours(totalMinutesAllTime)}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
            <div className="text-xs text-[var(--sq-text-muted)]">Studied Today</div>
            <div className="text-xl font-bold text-[var(--sq-accent-fg)] mt-0.5 tabular-nums font-display">
              {formatMinutes(todayLoggedMinutes)}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
            <div className="text-xs text-[var(--sq-text-muted)]">Avg Session Length</div>
            <div className="text-xl font-bold text-[var(--sq-text)] mt-0.5 tabular-nums font-display">
              {avgSessionMinutes} min
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
            <div className="text-xs text-[var(--sq-text-muted)]">Completed Sprints</div>
            <div className="text-xl font-bold text-[var(--sq-text)] mt-0.5 tabular-nums font-display">
              {totalSessionsCount} Sessions
            </div>
          </div>
        </div>
      </div>

      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--sq-text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search logs by course, note, or date..."
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl bg-[var(--sq-surface)] border border-[var(--sq-border)] text-[var(--sq-text)] placeholder-[var(--sq-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--sq-accent)]"
          />
        </div>

        {/* Data Tools: Export / Import / Reset */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            title="Export data backup as JSON"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--sq-text-secondary)] bg-[var(--sq-surface)] border border-[var(--sq-border)] hover:border-[var(--sq-accent)] rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".json"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            title="Import data from JSON backup"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--sq-text-secondary)] bg-[var(--sq-surface)] border border-[var(--sq-border)] hover:border-[var(--sq-accent)] rounded-lg transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
          </button>

          <button
            onClick={resetToSampleData}
            title="Reset to initial sample demo data"
            className="p-1.5 text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Sessions Table */}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl overflow-hidden shadow-xs">
        {filteredSessions.length === 0 ? (
          <div className="text-center py-16 px-4">
            <Clock className="w-12 h-12 mx-auto text-[var(--sq-text-muted)] mb-3" />
            <h4 className="font-bold text-sm text-[var(--sq-text)]">
              No study sessions found
            </h4>
            <p className="text-xs text-[var(--sq-text-muted)] mt-1 max-w-sm mx-auto">
              {searchQuery
                ? 'Try clearing your search query to see past sessions.'
                : 'Start a Pomodoro sprint or log your offline study hours to begin building your history.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[var(--sq-subtle)] text-[var(--sq-text-muted)] uppercase text-[11px] tracking-wider border-b border-[var(--sq-border)]">
                <tr>
                  <th className="py-3.5 px-4 sm:px-6 font-semibold">Date &amp; Time</th>
                  <th className="py-3.5 px-4 font-semibold">Course</th>
                  <th className="py-3.5 px-4 font-semibold">Duration</th>
                  <th className="py-3.5 px-4 font-semibold hidden md:table-cell">Mode</th>
                  <th className="py-3.5 px-4 font-semibold hidden lg:table-cell">Notes</th>
                  <th className="py-3.5 px-4 font-semibold">XP</th>
                  <th className="py-3.5 px-4 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--sq-border)]">
                {filteredSessions.map((session) => {
                  const dateObj = new Date(session.timestamp);
                  const dateFormatted = dateObj.toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });
                  const timeFormatted = dateObj.toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                  });

                  return (
                    <tr
                      key={session.id}
                      className="hover:bg-[var(--sq-canvas)] transition-colors"
                    >
                      {/* Date & Time */}
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                        <div className="font-medium text-[var(--sq-text)]">
                          {dateFormatted}
                        </div>
                        <div className="text-[11px] text-[var(--sq-text-muted)] tabular-nums">
                          {timeFormatted}
                        </div>
                      </td>

                      {/* Course */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[var(--sq-text)] max-w-[200px] truncate">
                          {session.courseName}
                        </div>
                      </td>

                      {/* Duration */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-bold text-[var(--sq-accent-fg)] tabular-nums">
                          {session.durationMinutes} min
                        </span>
                      </td>

                      {/* Mode */}
                      <td className="py-3.5 px-4 whitespace-nowrap capitalize text-[var(--sq-text-muted)] hidden md:table-cell">
                        {session.mode}
                      </td>

                      {/* Notes */}
                      <td className="py-3.5 px-4 hidden lg:table-cell max-w-xs truncate text-[var(--sq-text-muted)]">
                        {isPrivacyScrubbed
                          ? '[Scrubbed by IT Privacy Scrubber]'
                          : session.notes || '—'}
                      </td>

                      {/* XP */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-semibold text-amber-600 dark:text-amber-400 tabular-nums text-xs">
                          +{session.xpEarned} XP
                        </span>
                      </td>

                      {/* Delete Action */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => deleteStudySession(session.id)}
                          disabled={isPrivacyScrubbed}
                          title={isPrivacyScrubbed ? 'Disabled in Read-Only Audit Mode' : 'Delete session'}
                          className="p-1.5 text-[var(--sq-text-muted)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
