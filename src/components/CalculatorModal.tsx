import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  calculateCourseDailyMinutes,
  calculateWeeklyHours,
  formatMinutes,
  DEFAULT_CALCULATOR_SETTINGS,
} from '../utils/calculator';
import {
  X,
  Calculator,
  RotateCcw,
  Info,
} from 'lucide-react';

export const CalculatorModal: React.FC = () => {
  const {
    isCalculatorModalOpen,
    setIsCalculatorModalOpen,
    calculatorSettings,
    updateCalculatorSettings,
    courses,
    recalculateAllTargets,
  } = useApp();

  const [hoursPerCredit, setHoursPerCredit] = useState(
    calculatorSettings.studyHoursPerCredit
  );
  const [studyDays, setStudyDays] = useState(
    calculatorSettings.studyDaysPerWeek
  );
  const [difficultyScaling, setDifficultyScaling] = useState(
    calculatorSettings.difficultyScaling
  );

  useEffect(() => {
    if (isCalculatorModalOpen) {
      setHoursPerCredit(calculatorSettings.studyHoursPerCredit);
      setStudyDays(calculatorSettings.studyDaysPerWeek);
      setDifficultyScaling(calculatorSettings.difficultyScaling);
    }
  }, [isCalculatorModalOpen, calculatorSettings]);

  if (!isCalculatorModalOpen) return null;

  const tempSettings = {
    ...calculatorSettings,
    studyHoursPerCredit: hoursPerCredit,
    studyDaysPerWeek: studyDays,
    difficultyScaling,
  };

  const previewWeeklyHours = courses.reduce(
    (sum, c) => sum + calculateWeeklyHours(c, tempSettings),
    0
  );
  const previewDailyMinutes = courses.reduce(
    (sum, c) => sum + calculateCourseDailyMinutes(c, tempSettings),
    0
  );

  const handleApply = () => {
    updateCalculatorSettings(tempSettings);
    recalculateAllTargets();
    setIsCalculatorModalOpen(false);
  };

  const handleResetToDefault = () => {
    setHoursPerCredit(DEFAULT_CALCULATOR_SETTINGS.studyHoursPerCredit);
    setStudyDays(DEFAULT_CALCULATOR_SETTINGS.studyDaysPerWeek);
    setDifficultyScaling(DEFAULT_CALCULATOR_SETTINGS.difficultyScaling);
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto p-4 sm:p-6 flex items-center justify-center bg-black/50 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) setIsCalculatorModalOpen(false);
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="calculator-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl flex flex-col overflow-hidden bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-3xl shadow-2xl relative">
        {/* Pinned Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-6 sm:px-8 pt-6 pb-4 border-b border-[var(--sq-border)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--sq-accent-soft)] text-[var(--sq-accent-fg)] flex items-center justify-center shrink-0">
              <Calculator className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="calculator-modal-title"
                className="text-lg sm:text-xl font-bold text-[var(--sq-text)] font-display"
              >
                Smart Workload Target Calculator
              </h3>
              <p className="text-xs text-[var(--sq-text-muted)]">
                Scientifically calibrated study hour distribution based on credit weight and rigor
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsCalculatorModalOpen(false)}
            aria-label="Close calculator modal"
            className="p-1.5 rounded-lg text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Middle Content */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 sm:px-8 py-5 space-y-6">
          {/* Educational Note */}
          <div className="p-3.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] flex items-start gap-3">
            <Info className="w-4 h-4 text-[var(--sq-accent-fg)] shrink-0 mt-0.5" />
            <p className="text-xs text-[var(--sq-text-secondary)] leading-relaxed">
              The collegiate standard recommends <strong>2 hours of independent study per 1 enrolled credit hour per week</strong>. StudyQuest scales this dynamically using course difficulty (0.75x to 1.50x) and divides the workload across your active study days so you never feel overwhelmed.
            </p>
          </div>

          {/* Sliders & Toggles */}
          <div className="space-y-5">
            {/* Slider 1: Study Hours per Credit */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--sq-text)]">
                  Weekly Study Hours per Credit Hour
                </label>
                <span className="text-xs font-bold text-[var(--sq-accent-fg)] tabular-nums font-mono">
                  {hoursPerCredit.toFixed(1)} hrs / credit / week
                </span>
              </div>
              <input
                type="range"
                min="1.0"
                max="3.5"
                step="0.1"
                value={hoursPerCredit}
                onChange={(e) => setHoursPerCredit(Number(e.target.value))}
                className="w-full accent-[var(--sq-accent)] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-[var(--sq-text-muted)] mt-1">
                <span>1.0h (Light Review)</span>
                <span>2.0h (Standard College Rule)</span>
                <span>3.5h (Intensive Honor/STEM)</span>
              </div>
            </div>

            {/* Slider 2: Study Days per Week */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--sq-text)]">
                  Active Study Days per Week
                </label>
                <span className="text-xs font-bold text-[var(--sq-accent-fg)] tabular-nums font-mono">
                  {studyDays} Days ({7 - studyDays} Rest Day{7 - studyDays === 1 ? '' : 's'})
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[4, 5, 6, 7].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setStudyDays(days)}
                    className={`py-2 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                      studyDays === days
                        ? 'bg-[var(--sq-accent)] text-white border-[var(--sq-accent)] shadow-xs'
                        : 'bg-[var(--sq-canvas)] text-[var(--sq-text-muted)] border-[var(--sq-border)] hover:border-[var(--sq-accent)]'
                    }`}
                  >
                    {days} Days / wk
                  </button>
                ))}
              </div>
            </div>

            {/* Toggle: Difficulty Scaling */}
            <div className="p-3.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[var(--sq-text)]">
                  Weight Targets by Course Difficulty &amp; Priority
                </div>
                <p className="text-[11px] text-[var(--sq-text-muted)] mt-0.5">
                  Automatically allocate more daily study time to 4★ and 5★ rigorous classes.
                </p>
              </div>
              <input
                type="checkbox"
                checked={difficultyScaling}
                onChange={(e) => setDifficultyScaling(e.target.checked)}
                className="w-5 h-5 accent-[var(--sq-accent)] rounded-md cursor-pointer shrink-0"
              />
            </div>
          </div>

          {/* Live Simulation Preview Matrix */}
          <div className="p-4 rounded-2xl bg-[var(--sq-subtle)] border border-[var(--sq-border)]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-3 font-semibold text-[var(--sq-text-secondary)]">
              <span>Calibrated Schedule Simulation</span>
              <div className="flex items-center gap-3">
                <span>Weekly: <strong className="text-[var(--sq-text)]">{previewWeeklyHours.toFixed(1)} hrs</strong></span>
                <span>Daily Target: <strong className="text-[var(--sq-accent-fg)]">{formatMinutes(previewDailyMinutes)}</strong></span>
              </div>
            </div>

            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {courses.map((course) => {
                const previewCourseMins = calculateCourseDailyMinutes(course, tempSettings);
                const previewCourseWeekly = calculateWeeklyHours(course, tempSettings);

                return (
                  <div
                    key={course.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-[var(--sq-surface)] text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="font-mono font-bold text-[var(--sq-accent-fg)] text-[11px]">
                        {course.code}
                      </span>
                      <span className="truncate text-[var(--sq-text)]">
                        {course.name}
                      </span>
                      <span className="text-[10px] text-[var(--sq-text-muted)]">
                        ({course.creditHours}cr · Diff {course.difficulty}/5)
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums font-semibold text-[var(--sq-text)]">
                      <span>{formatMinutes(previewCourseMins)} / day</span>
                      <span className="text-[var(--sq-text-muted)] font-normal text-[11px]">
                        ({previewCourseWeekly}h/wk)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Pinned Bottom Action Bar */}
        <div className="shrink-0 px-6 sm:px-8 py-4 border-t border-[var(--sq-border)] flex flex-wrap items-center justify-between gap-3 bg-[var(--sq-surface)]">
          <button
            type="button"
            onClick={handleResetToDefault}
            className="flex items-center gap-1.5 text-xs font-semibold text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Defaults</span>
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsCalculatorModalOpen(false)}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-xl shadow-sm transition-all cursor-pointer"
            >
              Apply to All Courses
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
