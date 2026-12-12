import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Course, PriorityLevel } from '../types';
import { calculateCourseDailyMinutes, calculateWeeklyHours } from '../utils/calculator';
import { X, BookOpen, Clock, HelpCircle, Check } from 'lucide-react';

const WARM_COLORS = [
  '#C2410C', // Terracotta
  '#D97706', // Amber
  '#B45309', // Bronze
  '#0D9488', // Warm Teal
  '#7C3AED', // Muted Violet
  '#BE123C', // Crimson Rose
  '#15803D', // Forest Sage
];

const DIFFICULTY_LABELS: Record<number, string> = {
  1: 'Introductory / Light Reading',
  2: 'Moderate / Manageable Workload',
  3: 'Standard Collegiate Rigor',
  4: 'Demanding / Heavy Problem Sets',
  5: 'Extremely Rigorous / Lab & Research',
};

export const CourseModal: React.FC = () => {
  const {
    isCourseModalOpen,
    setIsCourseModalOpen,
    editingCourse,
    setEditingCourse,
    addCourse,
    updateCourse,
    calculatorSettings,
  } = useApp();

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [creditHours, setCreditHours] = useState(3);
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [difficulty, setDifficulty] = useState(3);
  const [color, setColor] = useState(WARM_COLORS[0]);
  const [instructor, setInstructor] = useState('');
  const [notes, setNotes] = useState('');
  const [manualOverride, setManualOverride] = useState(false);
  const [customTargetMinutes, setCustomTargetMinutes] = useState(30);

  // Populate form if editing
  useEffect(() => {
    if (editingCourse) {
      setName(editingCourse.name);
      setCode(editingCourse.code);
      setCreditHours(editingCourse.creditHours);
      setPriority(editingCourse.priority);
      setDifficulty(editingCourse.difficulty);
      setColor(editingCourse.color || WARM_COLORS[0]);
      setInstructor(editingCourse.instructor || '');
      setNotes(editingCourse.notes || '');
      setCustomTargetMinutes(editingCourse.targetDailyMinutes);
    } else {
      setName('');
      setCode('');
      setCreditHours(3);
      setPriority('medium');
      setDifficulty(3);
      setColor(WARM_COLORS[Math.floor(Math.random() * WARM_COLORS.length)]);
      setInstructor('');
      setNotes('');
      setManualOverride(false);
      setCustomTargetMinutes(35);
    }
  }, [editingCourse, isCourseModalOpen]);

  if (!isCourseModalOpen) return null;

  // Live auto-calculated target
  const calculatedDaily = calculateCourseDailyMinutes(
    { creditHours, difficulty, priority },
    calculatorSettings
  );
  const calculatedWeekly = calculateWeeklyHours(
    { creditHours, difficulty, priority },
    calculatorSettings
  );

  const finalTargetMinutes = manualOverride ? customTargetMinutes : calculatedDaily;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return;

    if (editingCourse) {
      updateCourse(editingCourse.id, {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        creditHours: Number(creditHours),
        priority,
        difficulty: Number(difficulty),
        color,
        instructor: instructor.trim(),
        notes: notes.trim(),
        targetDailyMinutes: finalTargetMinutes,
      });
    } else {
      addCourse({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        creditHours: Number(creditHours),
        priority,
        difficulty: Number(difficulty),
        color,
        instructor: instructor.trim(),
        notes: notes.trim(),
        targetDailyMinutes: finalTargetMinutes,
      });
    }

    setIsCourseModalOpen(false);
    setEditingCourse(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative my-8">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--sq-border)]">
          <div>
            <h3 className="text-lg sm:text-xl font-bold text-[var(--sq-text)] font-display">
              {editingCourse ? 'Edit Course Details' : 'Enroll New Course'}
            </h3>
            <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
              Set credit load and difficulty to calculate daily study targets.
            </p>
          </div>
          <button
            onClick={() => {
              setIsCourseModalOpen(false);
              setEditingCourse(null);
            }}
            className="p-1.5 rounded-lg text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Code & Name Row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-1">
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                Course Code *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. CS 301"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm font-mono uppercase rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-1 focus:ring-[var(--sq-accent)]"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                Course Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Data Structures & Algorithms"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-1 focus:ring-[var(--sq-accent)]"
              />
            </div>
          </div>

          {/* Credit Hours & Priority */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-[var(--sq-text-secondary)]">
                  Credit Hours: <span className="font-bold text-[var(--sq-accent-fg)]">{creditHours} cr</span>
                </label>
              </div>
              <input
                type="range"
                min="1"
                max="6"
                step="1"
                value={creditHours}
                onChange={(e) => setCreditHours(Number(e.target.value))}
                className="w-full accent-[var(--sq-accent)] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-[var(--sq-text-muted)] mt-0.5">
                <span>1 Credit</span>
                <span>3 Credits</span>
                <span>6 Credits</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-1 focus:ring-[var(--sq-accent)] cursor-pointer capitalize"
              >
                <option value="high">High Priority (+20% study focus)</option>
                <option value="medium">Medium Priority (Standard)</option>
                <option value="low">Low Priority (-15% study focus)</option>
              </select>
            </div>
          </div>

          {/* Difficulty Level Slider (1 to 5) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-[var(--sq-text-secondary)]">
                Difficulty Rating: <span className="font-bold text-[var(--sq-accent-fg)]">{difficulty} / 5</span>
              </label>
              <span className="text-[11px] text-[var(--sq-text-muted)]">
                {DIFFICULTY_LABELS[difficulty]}
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="5"
              step="1"
              value={difficulty}
              onChange={(e) => setDifficulty(Number(e.target.value))}
              className="w-full accent-[var(--sq-accent)] cursor-pointer"
            />
          </div>

          {/* Live Study Target Preview Box */}
          <div className="p-3.5 rounded-2xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--sq-text-secondary)] font-semibold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />
                Calculated Study Quota
              </span>
              <button
                type="button"
                onClick={() => setManualOverride(!manualOverride)}
                className="text-[11px] text-[var(--sq-accent-fg)] hover:underline cursor-pointer"
              >
                {manualOverride ? 'Revert to Auto-Formula' : 'Set Custom Minutes'}
              </button>
            </div>

            {manualOverride ? (
              <div className="mt-2.5 flex items-center gap-3">
                <input
                  type="number"
                  min="10"
                  max="360"
                  step="5"
                  value={customTargetMinutes}
                  onChange={(e) => setCustomTargetMinutes(Number(e.target.value))}
                  className="w-24 px-3 py-1.5 text-xs font-bold rounded-lg bg-[var(--sq-surface)] border border-[var(--sq-border)] text-[var(--sq-text)]"
                />
                <span className="text-xs text-[var(--sq-text-muted)]">minutes daily target</span>
              </div>
            ) : (
              <div className="mt-2 flex items-baseline justify-between text-xs">
                <div>
                  <span className="text-lg font-bold text-[var(--sq-text)] tabular-nums font-display">
                    {calculatedDaily} min
                  </span>
                  <span className="text-[var(--sq-text-muted)] ml-1.5">daily recommendation</span>
                </div>
                <span className="text-[var(--sq-text-muted)] tabular-nums font-medium">
                  ~{calculatedWeekly} hrs/week
                </span>
              </div>
            )}
          </div>

          {/* Instructor & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                Instructor / Professor (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Dr. Vance"
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-1 focus:ring-[var(--sq-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                Course Accent Palette
              </label>
              <div className="flex items-center gap-2 pt-1">
                {WARM_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className="w-6 h-6 rounded-full flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                    style={{ backgroundColor: c }}
                  >
                    {color === c && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
              Study Objectives / Syllabus Notes (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="Key concepts, midterm dates, lab expectations..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-1 focus:ring-[var(--sq-accent)]"
            />
          </div>

          {/* Form Actions */}
          <div className="pt-4 border-t border-[var(--sq-border)] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setIsCourseModalOpen(false);
                setEditingCourse(null);
              }}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-xl shadow-sm transition-all cursor-pointer"
            >
              {editingCourse ? 'Save Changes' : 'Enroll Course'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
