import React, { useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { soundController } from '../utils/audio';
import { formatMinutes } from '../utils/calculator';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Volume2,
  VolumeX,
  Sparkles,
} from 'lucide-react';

export const StudyTimerView: React.FC = () => {
  const {
    courses,
    selectedCourseForTimer,
    setSelectedCourseForTimer,
    timerMode,
    setTimerMode,
    pomodoroDurationMinutes,
    setPomodoroPresetMinutes,
    pomodoroIsRunning,
    pomodoroRemainingSeconds,
    stopwatchIsRunning,
    stopwatchElapsedSeconds,
    activeTimerCourse,
    isAmbientOn,
    toggleAmbientSound,
    timerSessionNotes,
    setTimerSessionNotes,
    toggleTimerRunning,
    resetActiveTimer,
    completeAndLogTimer,
  } = useApp();

  // Default selectedCourseForTimer cleanly if not set yet
  useEffect(() => {
    if (!selectedCourseForTimer && courses.length > 0) {
      setSelectedCourseForTimer(courses[0]);
    }
  }, [selectedCourseForTimer, courses, setSelectedCourseForTimer]);

  const isRunning = timerMode === 'pomodoro' ? pomodoroIsRunning : stopwatchIsRunning;
  const currentSeconds =
    timerMode === 'pomodoro' ? pomodoroRemainingSeconds : stopwatchElapsedSeconds;

  const minutes = Math.floor(currentSeconds / 60);
  const seconds = currentSeconds % 60;
  const timeFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  // Circular progress calculation
  const totalTargetSec = timerMode === 'pomodoro' ? pomodoroDurationMinutes * 60 : 3600;
  const progressRatio =
    timerMode === 'pomodoro'
      ? Math.max(0, Math.min(1, (totalTargetSec - pomodoroRemainingSeconds) / totalTargetSec))
      : (stopwatchElapsedSeconds % 3600) / 3600;
  const circumference = 2 * Math.PI * 130;
  const strokeDashoffset = circumference - progressRatio * circumference;

  // Potential XP gain
  const potentialXp =
    timerMode === 'pomodoro'
      ? pomodoroDurationMinutes * 10
      : Math.max(10, Math.floor(stopwatchElapsedSeconds / 60) * 10);

  const canFinishEarly =
    timerMode === 'pomodoro'
      ? pomodoroRemainingSeconds < pomodoroDurationMinutes * 60
      : stopwatchElapsedSeconds > 0;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Timer Container Card */}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-3xl p-6 sm:p-10 shadow-xs flex flex-col items-center">
        {/* Mode Switcher — switching tabs preserves background timer state */}
        <div className="flex items-center gap-1 p-1 bg-[var(--sq-subtle)] rounded-xl border border-[var(--sq-border)]">
          <button
            type="button"
            onClick={() => {
              soundController.playClick();
              setTimerMode('pomodoro');
            }}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              timerMode === 'pomodoro'
                ? 'bg-[var(--sq-canvas)] text-[var(--sq-text)] shadow-xs'
                : 'text-[var(--sq-text-muted)] hover:text-[var(--sq-text)]'
            }`}
          >
            <span>Pomodoro Focus</span>
            {pomodoroIsRunning && timerMode !== 'pomodoro' && (
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--sq-accent)] animate-pulse" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              soundController.playClick();
              setTimerMode('stopwatch');
            }}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              timerMode === 'stopwatch'
                ? 'bg-[var(--sq-canvas)] text-[var(--sq-text)] shadow-xs'
                : 'text-[var(--sq-text-muted)] hover:text-[var(--sq-text)]'
            }`}
          >
            <span>Open Stopwatch</span>
            {stopwatchIsRunning && timerMode !== 'stopwatch' && (
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--sq-accent)] animate-pulse" />
            )}
          </button>
        </div>

        {/* Course Selector Dropdown */}
        <div className="mt-6 w-full max-w-sm">
          <label className="block text-center text-xs font-semibold text-[var(--sq-text-muted)] mb-1.5">
            Target Course to Focus On
          </label>
          <select
            value={activeTimerCourse?.id || ''}
            onChange={(e) => {
              const found = courses.find((c) => c.id === e.target.value);
              if (found) setSelectedCourseForTimer(found);
            }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-sm font-semibold text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40 text-center cursor-pointer"
          >
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.code} - {course.name} ({course.creditHours} Credits · Diff {course.difficulty}/5)
              </option>
            ))}
          </select>
        </div>

        {/* Pomodoro Presets */}
        {timerMode === 'pomodoro' && (
          <div className="flex items-center gap-2 mt-4">
            {[15, 25, 45, 60].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setPomodoroPresetMinutes(mins)}
                disabled={pomodoroIsRunning}
                className={`px-3 py-1 text-xs font-medium rounded-lg border transition-all cursor-pointer ${
                  pomodoroDurationMinutes === mins
                    ? 'bg-[var(--sq-accent)] text-white border-[var(--sq-accent)]'
                    : 'bg-[var(--sq-canvas)] text-[var(--sq-text-muted)] border-[var(--sq-border)] hover:border-[var(--sq-accent)]'
                } ${pomodoroIsRunning ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {mins}m
              </button>
            ))}
          </div>
        )}

        {/* Circular Display */}
        <div className="relative mt-8 mb-6 flex items-center justify-center">
          <svg className="w-64 h-64 sm:w-72 sm:h-72 transform -rotate-90">
            {/* Background Track */}
            <circle
              cx="50%"
              cy="50%"
              r="130"
              stroke="currentColor"
              strokeWidth="8"
              fill="transparent"
              className="text-[var(--sq-border)]"
            />
            {/* Active Progress Ring */}
            <circle
              cx="50%"
              cy="50%"
              r="130"
              stroke="currentColor"
              strokeWidth="8"
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="text-[var(--sq-accent)] transition-all duration-300"
            />
          </svg>

          {/* Time Numerals in Center */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-5xl sm:text-6xl font-extrabold text-[var(--sq-text)] font-mono tabular-nums tracking-tight">
              {timeFormatted}
            </span>
            <div className="flex items-center gap-1.5 mt-2 text-xs font-semibold text-[var(--sq-text-muted)]">
              {isRunning ? (
                <span className="flex items-center gap-1.5 text-[var(--sq-accent-fg)]">
                  <span className="w-2 h-2 rounded-full bg-[var(--sq-accent)] animate-ping" />
                  Focus in Progress
                </span>
              ) : (
                <span>{timerMode === 'pomodoro' ? 'Ready to Focus' : 'Stopwatch Paused'}</span>
              )}
            </div>
            {activeTimerCourse && (
              <span className="text-xs text-[var(--sq-text-muted)] mt-1 max-w-[180px] truncate">
                {activeTimerCourse.code} · {formatMinutes(activeTimerCourse.targetDailyMinutes)} daily target
              </span>
            )}
          </div>
        </div>

        {/* Main Controls */}
        <div className="flex items-center gap-4 mt-2">
          <button
            type="button"
            onClick={resetActiveTimer}
            title="Reset timer"
            className="p-3.5 rounded-2xl bg-[var(--sq-subtle)] text-[var(--sq-text-secondary)] hover:bg-[var(--sq-elevated)] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={toggleTimerRunning}
            className="flex items-center justify-center w-16 h-16 rounded-3xl bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] text-white shadow-md active:scale-95 transition-all cursor-pointer"
          >
            {isRunning ? (
              <Pause className="w-7 h-7 fill-current" />
            ) : (
              <Play className="w-7 h-7 fill-current ml-1" />
            )}
          </button>

          <button
            type="button"
            onClick={completeAndLogTimer}
            disabled={!canFinishEarly}
            title="Finish & log session now"
            className="p-3.5 rounded-2xl bg-[var(--sq-subtle)] text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="w-5 h-5" />
          </button>
        </div>

        {/* Bottom Ambient Sound & XP Indicator */}
        <div className="w-full max-w-md mt-8 pt-6 border-t border-[var(--sq-border)] flex items-center justify-between">
          {/* Ambient Noise Button */}
          <button
            type="button"
            onClick={toggleAmbientSound}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              isAmbientOn
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-500 text-amber-800 dark:text-amber-300'
                : 'bg-[var(--sq-canvas)] border-[var(--sq-border)] text-[var(--sq-text-muted)] hover:text-[var(--sq-text)]'
            }`}
          >
            {isAmbientOn ? <Volume2 className="w-4 h-4 text-amber-600" /> : <VolumeX className="w-4 h-4" />}
            <span>{isAmbientOn ? 'Cafe Rain: Active' : 'Cafe Ambient Sound'}</span>
          </button>

          {/* XP Reward Preview */}
          <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-semibold tabular-nums">
            <Sparkles className="w-3.5 h-3.5" />
            <span>+{potentialXp} XP reward</span>
          </div>
        </div>

        {/* Quick Session Notes */}
        <div className="w-full max-w-md mt-4">
          <input
            type="text"
            value={timerSessionNotes}
            onChange={(e) => setTimerSessionNotes(e.target.value)}
            placeholder="Topic studied (e.g. Chapter 4 problem set, essay draft)..."
            className="w-full px-3.5 py-2 text-xs rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] placeholder-[var(--sq-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--sq-accent)]"
          />
        </div>
      </div>
    </div>
  );
};
