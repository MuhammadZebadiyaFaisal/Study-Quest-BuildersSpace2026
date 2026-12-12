import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { X, Clock, BookOpen, Sparkles } from 'lucide-react';

export const ManualLogModal: React.FC = () => {
  const {
    isManualLogModalOpen,
    setIsManualLogModalOpen,
    courses,
    logStudySession,
  } = useApp();

  const [courseId, setCourseId] = useState<string>(courses[0]?.id || '');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [notes, setNotes] = useState('');

  if (!isManualLogModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (durationMinutes <= 0) return;

    logStudySession({
      courseId: courseId || courses[0]?.id || 'general',
      durationMinutes: Number(durationMinutes),
      mode: 'manual',
      notes: notes.trim() || 'Offline focused study session',
    });

    setIsManualLogModalOpen(false);
    setNotes('');
  };

  const calculatedXp = Math.round(durationMinutes * 10);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl relative">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--sq-border)]">
          <div>
            <h3 className="text-lg font-bold text-[var(--sq-text)] font-display">
              Log Offline Study Session
            </h3>
            <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
              Record time studied without the timer to earn XP and maintain your streak.
            </p>
          </div>
          <button
            onClick={() => setIsManualLogModalOpen(false)}
            className="p-1.5 rounded-lg text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
              Select Course *
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-1 focus:ring-[var(--sq-accent)] cursor-pointer"
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} - {course.name} ({course.creditHours} cr)
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-[var(--sq-text-secondary)]">
                Time Studied (Minutes) *
              </label>
              <span className="text-xs font-bold text-[var(--sq-accent-fg)] tabular-nums font-mono">
                {durationMinutes} min ({Math.floor(durationMinutes / 60)}h {durationMinutes % 60}m)
              </span>
            </div>
            <input
              type="range"
              min="10"
              max="240"
              step="5"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full accent-[var(--sq-accent)] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-[var(--sq-text-muted)] mt-1">
              <span>15 min</span>
              <span>1 hour</span>
              <span>2 hours</span>
              <span>4 hours</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
              Session Focus Topics / Notes
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Completed Chapter 5 exercises, reviewed lecture slides..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-1 focus:ring-[var(--sq-accent)]"
            />
          </div>

          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-400/40 flex items-center justify-between text-xs text-amber-800 dark:text-amber-200 font-semibold">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Scholar XP Reward
            </span>
            <span className="tabular-nums font-mono text-sm">+{calculatedXp} XP</span>
          </div>

          <div className="pt-3 border-t border-[var(--sq-border)] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsManualLogModalOpen(false)}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-xl shadow-sm transition-all cursor-pointer"
            >
              Log Session
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
