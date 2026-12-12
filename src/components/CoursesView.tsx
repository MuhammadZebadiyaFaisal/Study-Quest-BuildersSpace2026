import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { CourseMaterial, PriorityLevel, SubscriptionTier } from '../types';
import {
  formatMinutes,
  formatHours,
  calculateWeeklyHours,
} from '../utils/calculator';
import { predictCourseExamReadiness } from '../utils/mlEngines';
import {
  BookOpen,
  Plus,
  Search,
  Filter,
  Play,
  Pencil,
  Trash2,
  Clock,
  HelpCircle,
  RotateCcw,
  ShieldCheck,
  FolderOpen,
  Eye,
  Download,
  Layers,
  X,
  FileText,
  Mic,
  Lock,
} from 'lucide-react';

const DIFFICULTY_LABELS: Record<number, string> = {
  1: 'Introductory',
  2: 'Moderate',
  3: 'Standard University Rigor',
  4: 'Demanding / Heavy',
  5: 'Extremely Rigorous / Lab',
};

interface CoursesViewProps {
  subscriptionTier?: SubscriptionTier;
}

export const CoursesView: React.FC<CoursesViewProps> = ({ subscriptionTier: propTier }) => {
  const {
    courses,
    sessions,
    completedScorecards,
    calculatorSettings,
    setIsCourseModalOpen,
    setEditingCourse,
    deleteCourse,
    activeEnrolledStudent,
    startQuickTimer,
    startOralViva,
    recalculateAllTargets,
    setIsCalculatorModalOpen,
    courseMaterials,
    defendCourseMaterialInViva,
    subscriptionTier: contextTier,
  } = useApp();

  const activeTier = propTier ?? contextTier;

  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | PriorityLevel>('all');
  const [materialCourseFilter, setMaterialCourseFilter] = useState<string>('ALL');
  const [previewMaterial, setPreviewMaterial] = useState<CourseMaterial | null>(null);

  // Filter courses
  const filteredCourses = courses.filter((course) => {
    const matchesSearch =
      course.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      course.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (course.instructor && course.instructor.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesPriority = priorityFilter === 'all' || course.priority === priorityFilter;

    const matchesEnrollment =
      !activeEnrolledStudent ||
      activeEnrolledStudent.enrolledCourses.length === 0 ||
      activeEnrolledStudent.enrolledCourses.some(
        (ec) =>
          ec.replace(/[\s-]+/g, '').toUpperCase() ===
          course.code.replace(/[\s-]+/g, '').toUpperCase()
      );

    return matchesSearch && matchesPriority && matchesEnrollment;
  });

  // Distinct course codes for lecture vault filter
  const materialCourseCodes = useMemo(() => {
    const set = new Set<string>();
    courses.forEach((c) => set.add(c.code.toUpperCase()));
    courseMaterials.forEach((m) => set.add(m.courseCode.toUpperCase()));
    return ['ALL', ...Array.from(set)];
  }, [courses, courseMaterials]);

  const filteredMaterials = useMemo(() => {
    if (materialCourseFilter === 'ALL') return courseMaterials;
    const normFilter = materialCourseFilter.replace(/[^a-z0-9]/gi, '').toLowerCase();
    return courseMaterials.filter(
      (m) => m.courseCode.replace(/[^a-z0-9]/gi, '').toLowerCase() === normFilter
    );
  }, [courseMaterials, materialCourseFilter]);

  const handleDownloadMaterial = (mat: CourseMaterial) => {
    if (mat.fileDataBase64 && mat.mimeType) {
      const dataUrl = mat.fileDataBase64.startsWith('data:')
        ? mat.fileDataBase64
        : `data:${mat.mimeType};base64,${mat.fileDataBase64}`;
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = mat.materialName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    const blob = new Blob([mat.materialText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = mat.materialName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Calculate total study time logged per course
  const courseTotalMinutes: Record<string, number> = {};
  sessions.forEach((s) => {
    courseTotalMinutes[s.courseId] = (courseTotalMinutes[s.courseId] || 0) + s.durationMinutes;
  });

  const totalCredits = courses.reduce((acc, c) => acc + (Number(c.creditHours) || 0), 0);
  const totalDailyQuotaMinutes = courses.reduce((acc, c) => acc + c.targetDailyMinutes, 0);

  return (
    <div className="space-y-6">
      {/* Top Banner / Summary */}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--sq-text)] font-display">
              Course Workload &amp; Credits
            </h2>
            <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] mt-1">
              Configure course credit hours and difficulty to balance your daily study quotas, and access published lecture slides.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => recalculateAllTargets()}
              title="Recalculate all targets using standard formula"
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[var(--sq-text-secondary)] bg-[var(--sq-subtle)] hover:bg-[var(--sq-elevated)] border border-[var(--sq-border)] rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Recalculate</span>
            </button>
            <button
              onClick={() => {
                setEditingCourse(null);
                setIsCourseModalOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-lg shadow-xs transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Enroll Course</span>
            </button>
          </div>
        </div>

        {/* 3 Metric Pills */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-5 border-t border-[var(--sq-border)]">
          <div className="p-3.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
            <div className="text-xs text-[var(--sq-text-muted)]">Total Enrolled Courses</div>
            <div className="text-xl font-bold text-[var(--sq-text)] mt-0.5 tabular-nums font-display">
              {courses.length} Active Classes
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
            <div className="text-xs text-[var(--sq-text-muted)]">Semester Credit Load</div>
            <div className="text-xl font-bold text-[var(--sq-text)] mt-0.5 tabular-nums font-display">
              {totalCredits} Credit Hours
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
            <div className="text-xs text-[var(--sq-text-muted)]">Combined Daily Study Target</div>
            <div className="text-xl font-bold text-[var(--sq-accent-fg)] mt-0.5 tabular-nums font-display">
              {formatMinutes(totalDailyQuotaMinutes)} / day
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--sq-text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by course code, name, or professor..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-[var(--sq-surface)] border border-[var(--sq-border)] text-[var(--sq-text)] placeholder-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30 transition-all"
          />
        </div>

        {/* Priority Filter segmented buttons */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <span className="text-xs text-[var(--sq-text-muted)] whitespace-nowrap font-medium flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" />
            Priority:
          </span>
          <div className="flex items-center gap-1 p-1 bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-lg">
            {(['all', 'high', 'medium', 'low'] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => setPriorityFilter(lvl)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  priorityFilter === lvl
                    ? 'bg-[var(--sq-accent)] text-white shadow-xs'
                    : 'text-[var(--sq-text-muted)] hover:text-[var(--sq-text)]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Courses Grid */}
      {filteredCourses.length === 0 ? (
        <div className="text-center py-16 bg-[var(--sq-surface)] rounded-2xl border border-dashed border-[var(--sq-border-strong)]">
          <BookOpen className="w-12 h-12 mx-auto text-[var(--sq-text-muted)] mb-3" />
          <h3 className="text-base font-bold text-[var(--sq-text)]">
            No courses match your criteria
          </h3>
          <p className="text-xs text-[var(--sq-text-muted)] mt-1">
            Try adjusting your search terms or filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCourses.map((course) => {
            const weeklyEst = calculateWeeklyHours(course, calculatorSettings);
            const totalLogged = courseTotalMinutes[course.id] || 0;
            const bktReadiness = predictCourseExamReadiness(
              course.code,
              completedScorecards,
              sessions,
              courses
            );

            return (
              <div
                key={course.id}
                className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col justify-between hover:border-[var(--sq-border-strong)] transition-colors"
              >
                <div>
                  {/* Top Line: Code & Actions */}
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-sm text-[var(--sq-accent-fg)]">
                      {course.code}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditingCourse(course);
                          setIsCourseModalOpen(true);
                        }}
                        title="Edit Course"
                        className="p-1.5 text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] rounded-md transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteCourse(course.id)}
                        title="Delete Course"
                        className="p-1.5 text-[var(--sq-text-muted)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Course Title */}
                  <h3 className="text-base sm:text-lg font-bold text-[var(--sq-text)] mt-1.5 font-display line-clamp-1">
                    {course.name}
                  </h3>

                  {course.instructor && (
                    <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
                      {course.instructor}
                    </p>
                  )}

                  {/* Clean unboxed metadata with separators */}
                  <div className="mt-4 pt-3 border-t border-[var(--sq-border)] flex flex-wrap items-center gap-2 text-xs text-[var(--sq-text-secondary)]">
                    <span className="font-semibold text-[var(--sq-text)]">
                      {course.creditHours} Credits
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize font-medium">
                      {course.priority} Priority
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium">
                      Diff: {course.difficulty}/5 ({DIFFICULTY_LABELS[course.difficulty] || 'Standard'})
                    </span>
                  </div>

                  {/* Difficulty Visual Bars */}
                  <div className="mt-2.5 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <div
                        key={star}
                        className={`h-1.5 flex-1 rounded-full transition-colors ${
                          star <= course.difficulty
                            ? course.difficulty >= 4
                              ? 'bg-[var(--sq-accent)]'
                              : 'bg-amber-500'
                            : 'bg-[var(--sq-subtle)]'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Study Target Metrics */}
                  <div className="mt-4 p-3 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <div className="text-[11px] text-[var(--sq-text-muted)]">Daily Target</div>
                      <div className="font-bold text-sm text-[var(--sq-text)] tabular-nums mt-0.5">
                        {formatMinutes(course.targetDailyMinutes)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--sq-text-muted)]">Weekly Estimate</div>
                      <div className="font-bold text-sm text-[var(--sq-text)] tabular-nums mt-0.5">
                        {weeklyEst} hrs/wk
                      </div>
                    </div>
                  </div>

                  {/* Bayesian Exam Readiness (BKT) PRO Pill */}
                  <div className="mt-3">
                    {activeTier === 'pro' ? (
                      <div
                        title={`Bayesian Knowledge Tracing: P(Known)=${bktReadiness.pKnown} across ${bktReadiness.sessionsCount} defended viva(s) & logged study hours`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold tabular-nums ${
                          bktReadiness.readinessPct >= 75
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                            : bktReadiness.readinessPct >= 50
                            ? 'bg-[var(--sq-accent-soft)] border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)]'
                            : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-500/45 text-amber-800 dark:text-amber-300 text-[9px] font-extrabold uppercase tracking-wider">
                          PRO
                        </span>
                        <span>Predicted Exam Readiness: {bktReadiness.readinessPct}%</span>
                      </div>
                    ) : (
                      <div
                        title="Upgrade to StudyQuest PRO to unlock Bayesian Knowledge Tracing (BKT) Exam Readiness predictions"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--sq-subtle)] border border-[var(--sq-border)] text-[11px] font-semibold text-[var(--sq-text-muted)] cursor-help"
                      >
                        <Lock className="w-3 h-3 shrink-0" />
                        <span className="text-[9px] font-extrabold uppercase tracking-wider">PRO</span>
                        <span>Predicted Exam Readiness</span>
                      </div>
                    )}
                  </div>

                  {course.notes && (
                    <p className="text-xs text-[var(--sq-text-muted)] mt-3 line-clamp-2 leading-relaxed">
                      {course.notes}
                    </p>
                  )}
                </div>

                {/* Footer: Logged Time & Study Button */}
                <div className="mt-5 pt-3 border-t border-[var(--sq-border)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--sq-text-muted)] truncate">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span className="tabular-nums truncate">{formatHours(totalLogged)} logged total</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => startOralViva(course.id)}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--sq-accent-fg)] border border-[var(--sq-accent-border)] bg-[var(--sq-accent-soft)] hover:opacity-90 rounded-lg transition-opacity cursor-pointer whitespace-nowrap"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Defend (Viva)</span>
                    </button>
                    <button
                      onClick={() => startQuickTimer(course.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Focus</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lecture Slides & Notes Vault (Read-Only Student Access) */}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)] flex items-center justify-center shrink-0">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[var(--sq-text)] font-display">
                Lecture Slides &amp; Notes Vault
              </h3>
              <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
                Faculty-published slide decks and annotated notes. Preview, download, or defend any lecture directly in Oral Viva.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {materialCourseCodes.map((code) => {
              const active = materialCourseFilter === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setMaterialCourseFilter(code)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--sq-accent)] text-white border-[var(--sq-accent)]'
                      : 'bg-[var(--sq-canvas)] border-[var(--sq-border)] text-[var(--sq-text-secondary)] hover:border-[var(--sq-accent-border)]'
                  }`}
                >
                  {code}
                </button>
              );
            })}
          </div>
        </div>

        {filteredMaterials.length === 0 ? (
          <div className="p-8 rounded-xl bg-[var(--sq-canvas)] border border-dashed border-[var(--sq-border-strong)] text-center text-xs text-[var(--sq-text-muted)]">
            No lecture slides published for {materialCourseFilter} yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMaterials.map((mat) => {
              const fileType = mat.mimeType === 'application/pdf'
                ? 'PDF'
                : mat.mimeType?.startsWith('image/')
                ? 'Image'
                : /\.(cpp|c|h|py|js|ts|java)$/i.test(mat.materialName)
                ? 'Code'
                : 'Notes';

              return (
                <div
                  key={mat.materialId}
                  className="p-4.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] flex flex-col justify-between gap-4 hover:border-[var(--sq-border-strong)] transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)]">
                        {mat.courseCode}
                      </span>
                      <div className="flex items-center gap-2 text-[11px] text-[var(--sq-text-muted)]">
                        <span className="font-semibold px-1.5 py-0.5 rounded bg-[var(--sq-subtle)] border border-[var(--sq-border)]">
                          {fileType}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Layers className="w-3 h-3" />
                          {mat.slideCount}
                        </span>
                      </div>
                    </div>

                    <h4 className="font-bold text-sm text-[var(--sq-text)] mt-2.5 font-display line-clamp-2">
                      {mat.title}
                    </h4>
                    <p className="text-xs text-[var(--sq-text-muted)] mt-1 line-clamp-2 leading-relaxed">
                      {mat.description}
                    </p>
                    <div className="mt-2.5 text-[11px] text-[var(--sq-text-muted)] flex items-center justify-between">
                      <span className="truncate font-mono">{mat.materialName}</span>
                      <span className="shrink-0 ml-2">{mat.teacherName}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[var(--sq-border)] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewMaterial(mat)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--sq-surface)] border border-[var(--sq-border)] hover:border-[var(--sq-accent)] text-[var(--sq-text)] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadMaterial(mat)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--sq-surface)] border border-[var(--sq-border)] hover:border-[var(--sq-accent)] text-[var(--sq-text)] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[var(--sq-text-muted)]" />
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => defendCourseMaterialInViva(mat)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] text-white cursor-pointer whitespace-nowrap"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>Defend in Viva</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Explanatory Workload Card */}
      <div className="p-5 rounded-2xl bg-[var(--sq-subtle)] border border-[var(--sq-border)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <HelpCircle className="w-5 h-5 text-[var(--sq-accent-fg)] shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-bold text-[var(--sq-text)]">
              How are Daily Study Targets Calculated?
            </h4>
            <p className="text-xs text-[var(--sq-text-secondary)] mt-1 leading-relaxed max-w-2xl">
              StudyQuest applies the proven Academic Credit Rule (2 hours of study per 1 credit hour) weighted by course difficulty (from 0.75x to 1.5x) and priority factor, divided across your weekly study days. You can also customize individual course quotas manually anytime.
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsCalculatorModalOpen(true)}
          className="shrink-0 px-3.5 py-2 text-xs font-semibold text-[var(--sq-accent-fg)] bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-lg hover:border-[var(--sq-accent)] transition-colors cursor-pointer whitespace-nowrap"
        >
          Customize Formula Settings
        </button>
      </div>

      {/* Read-Only Lecture Slide / Note Preview Modal */}
      {previewMaterial && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewMaterial(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Lecture material preview"
        >
          <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--sq-border)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-[var(--sq-text-muted)]">
                  <span className="font-mono font-bold text-[var(--sq-accent-fg)]">
                    {previewMaterial.courseCode}
                  </span>
                  <span>·</span>
                  <span>{previewMaterial.teacherName}</span>
                  <span>·</span>
                  <span>{previewMaterial.slideCount} slides/pages</span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-[var(--sq-text)] font-display truncate mt-0.5">
                  {previewMaterial.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewMaterial(null)}
                className="p-1.5 rounded-lg text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] cursor-pointer shrink-0"
                aria-label="Close preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-6 bg-[var(--sq-canvas)]">
              {previewMaterial.fileDataBase64 && previewMaterial.mimeType === 'application/pdf' ? (
                <iframe
                  title={previewMaterial.materialName}
                  src={`data:application/pdf;base64,${previewMaterial.fileDataBase64}`}
                  className="w-full h-[55vh] rounded-xl border border-[var(--sq-border)] bg-white"
                />
              ) : previewMaterial.fileDataBase64 && previewMaterial.mimeType?.startsWith('image/') ? (
                <img
                  src={`data:${previewMaterial.mimeType};base64,${previewMaterial.fileDataBase64}`}
                  alt={previewMaterial.title}
                  className="max-h-[55vh] mx-auto rounded-xl border border-[var(--sq-border)] object-contain"
                />
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs text-[var(--sq-text-muted)] font-mono">
                    <FileText className="w-4 h-4 text-[var(--sq-accent-fg)]" />
                    <span>{previewMaterial.materialName}</span>
                  </div>
                  <pre className="p-4 rounded-xl bg-[var(--sq-surface)] border border-[var(--sq-border)] text-xs font-mono leading-relaxed text-[var(--sq-text)] whitespace-pre-wrap overflow-x-auto">
                    {previewMaterial.materialText}
                  </pre>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[var(--sq-border)] flex flex-wrap items-center justify-between gap-3 bg-[var(--sq-surface)]">
              <button
                type="button"
                onClick={() => handleDownloadMaterial(previewMaterial)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] hover:border-[var(--sq-accent)] text-[var(--sq-text)] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Artifact</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = previewMaterial;
                  setPreviewMaterial(null);
                  defendCourseMaterialInViva(target);
                }}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] text-white cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>Defend Lecture in Oral Viva →</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
