import { Calendar, Edit3, Plus, Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import { TactileButton } from '../components/InteractiveUI';
import { useAttendly } from '../state/AttendlyContext';
import type { DayOfWeek, SubjectType, TimetableSlot } from '../types/attendly';
import {
  COLLEGE_WEEK_DAYS,
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  formatTime12h,
} from '../utils/dates';
import { playSound, triggerHaptic, triggerSparkleFX } from '../utils/fx';

const TYPE_ACCENT: Record<SubjectType, string> = {
  Theory: 'border-l-indigo-500',
  Lab: 'border-l-emerald-500',
  Tutorial: 'border-l-violet-500',
  Other: 'border-l-amber-500',
};

export const TimetableScreen: React.FC = () => {
  const { data, addTimetableSlot, updateTimetableSlot, deleteTimetableSlot, showToast } =
    useAttendly();

  const [initialDay] = useState<DayOfWeek>(() => {
    const d = new Date().getDay() as DayOfWeek;
    return d === 0 ? 1 : d;
  });
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(initialDay);
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');

  const [showSlotModal, setShowSlotModal] = useState(false);
  const [editingSlot, setEditingSlot] = useState<TimetableSlot | null>(null);
  const [subjectId, setSubjectId] = useState<string>(data.subjects[0]?.id ?? '');
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>(initialDay);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [roomNumber, setRoomNumber] = useState('');
  const [teacherOverride, setTeacherOverride] = useState('');
  const [repeatsWeekly, setRepeatsWeekly] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const openAddModal = (day: DayOfWeek = selectedDay) => {
    playSound('pop');
    setEditingSlot(null);
    setSubjectId(data.subjects[0]?.id ?? '');
    setDayOfWeek(day);
    setStartTime('09:00');
    setEndTime('10:00');
    setRoomNumber('');
    setTeacherOverride('');
    setRepeatsWeekly(true);
    setError(null);
    setShowSlotModal(true);
  };

  const openEditModal = (slot: TimetableSlot) => {
    playSound('pop');
    setEditingSlot(slot);
    setSubjectId(slot.subjectId);
    setDayOfWeek(slot.dayOfWeek);
    setStartTime(slot.startTime);
    setEndTime(slot.endTime);
    setRoomNumber(slot.roomNumber ?? '');
    setTeacherOverride(slot.teacherOverride ?? '');
    setRepeatsWeekly(slot.repeatsWeekly);
    setError(null);
    setShowSlotModal(true);
  };

  const handleSaveSlot = (e: React.MouseEvent) => {
    if (!subjectId) {
      setError('Please add a subject first in Settings.');
      return;
    }
    if (!startTime || !endTime || endTime <= startTime) {
      setError('End time must be after start time.');
      return;
    }

    const payload = {
      subjectId,
      dayOfWeek,
      startTime,
      endTime,
      roomNumber: roomNumber.trim() || undefined,
      teacherOverride: teacherOverride.trim() || undefined,
      repeatsWeekly,
    };

    if (editingSlot) {
      updateTimetableSlot(editingSlot.id, payload);
      showToast('Timetable period updated.');
    } else {
      addTimetableSlot(payload);
      showToast('Timetable period added.');
    }
    triggerSparkleFX(e, editingSlot ? 'Period Updated ✨' : 'Period Added ✨');
    setSelectedDay(dayOfWeek);
    setShowSlotModal(false);
  };

  const daySlots = data.timetable
    .filter((t) => t.dayOfWeek === selectedDay)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const subjectMap = new Map(data.subjects.map((s) => [s.id, s]));

  return (
    <div className="space-y-4 pb-6 animate-fade-slide-up">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Weekly Timetable
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Monday to Saturday class schedule
          </p>
        </div>

        <div className="flex items-center gap-2">
          <TactileButton
            type="button"
            sound="toggle"
            rippleColor="rgba(99, 102, 241, 0.2)"
            onClick={() => setViewMode((v) => (v === 'day' ? 'week' : 'day'))}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs"
          >
            {viewMode === 'day' ? 'Week View' : 'Day View'}
          </TactileButton>
          <TactileButton
            type="button"
            sound="pop"
            onClick={() => openAddModal(selectedDay)}
            disabled={data.subjects.length === 0}
            className="px-3 py-2 rounded-xl bg-[#1E2A5E] dark:bg-indigo-600 text-white text-xs font-bold disabled:opacity-50 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </TactileButton>
        </div>
      </div>

      {viewMode === 'day' ? (
        <>
          {/* Day selector */}
          <div className="grid grid-cols-6 gap-1.5">
            {COLLEGE_WEEK_DAYS.map((day) => {
              const count = data.timetable.filter((t) => t.dayOfWeek === day).length;
              const active = selectedDay === day;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    playSound('tick');
                    triggerHaptic(10);
                    setSelectedDay(day);
                  }}
                  className={`tactile-btn py-2.5 rounded-2xl border text-center transition-all ${
                    active
                      ? 'bg-gradient-to-b from-[#1E2A5E] to-indigo-700 dark:from-indigo-500 dark:to-indigo-600 text-white border-transparent shadow-md shadow-indigo-900/20 animate-spring-pop'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700'
                  }`}
                >
                  <p className="text-xs font-extrabold">{DAY_NAMES_SHORT[day]}</p>
                  <p
                    className={`text-[10px] mt-0.5 ${
                      active ? 'text-indigo-200' : 'text-slate-400'
                    }`}
                  >
                    {count} cls
                  </p>
                </button>
              );
            })}
          </div>

          {/* Slots for selected day */}
          {daySlots.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 p-6 border border-slate-200/80 dark:border-slate-800 text-center shadow-xs animate-fade-slide-up">
              <Calendar className="w-8 h-8 text-indigo-400 mx-auto mb-2 animate-float-slow" />
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                No classes on {DAY_NAMES_FULL[selectedDay]}
              </p>
              <TactileButton
                type="button"
                sound="pop"
                rippleColor="rgba(99, 102, 241, 0.25)"
                onClick={() => openAddModal(selectedDay)}
                disabled={data.subjects.length === 0}
                className="mt-3 px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold"
              >
                + Add a period
              </TactileButton>
            </div>
          ) : (
            <div key={selectedDay} className="space-y-2.5">
              {daySlots.map((slot, idx) => {
                const subj = subjectMap.get(slot.subjectId);
                const teacher = slot.teacherOverride || subj?.teacherName;
                const accent = subj ? TYPE_ACCENT[subj.type] : 'border-l-slate-400';
                return (
                  <div
                    key={slot.id}
                    style={{ animationDelay: `${idx * 45}ms` }}
                    className={`interactive-card rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 border-l-4 ${accent} shadow-xs flex items-center justify-between gap-3 animate-fade-slide-up`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {subj?.name ?? 'Unknown Subject'}
                        </p>
                        {subj && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {subj.type}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium">
                        {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                        {slot.roomNumber ? ` · Room ${slot.roomNumber}` : ''}
                      </p>
                      {teacher && (
                        <p className="text-[11px] text-slate-400 mt-0.5">{teacher}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(slot)}
                        className="tactile-btn p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        aria-label="Edit period"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSound('absent');
                          triggerHaptic(16);
                          deleteTimetableSlot(slot.id);
                          showToast('Period removed from timetable.');
                        }}
                        className="tactile-btn p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                        aria-label="Delete period"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3 animate-fade-slide-up">
          {COLLEGE_WEEK_DAYS.map((day) => {
            const slots = data.timetable
              .filter((t) => t.dayOfWeek === day)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            return (
              <div
                key={day}
                className="rounded-2xl bg-white dark:bg-slate-900 p-3.5 border border-slate-200/80 dark:border-slate-800 shadow-xs"
              >
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    {DAY_NAMES_FULL[day]}
                  </h2>
                  <button
                    type="button"
                    onClick={() => openAddModal(day)}
                    className="tactile-btn text-xs font-semibold text-slate-500 hover:text-indigo-700 dark:hover:text-indigo-300"
                  >
                    + Add
                  </button>
                </div>
                {slots.length === 0 ? (
                  <p className="text-xs text-slate-400">No classes scheduled</p>
                ) : (
                  <div className="space-y-1.5">
                    {slots.map((slot) => {
                      const subj = subjectMap.get(slot.subjectId);
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => openEditModal(slot)}
                          className="tactile-btn w-full text-left flex items-center justify-between text-xs py-2 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50/60 dark:hover:bg-indigo-950/40"
                        >
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {subj?.name ?? 'Subject'}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {formatTime12h(slot.startTime)} –{' '}
                            {formatTime12h(slot.endTime)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Slot Modal */}
      {showSlotModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowSlotModal(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] p-5 space-y-3.5 border border-slate-200 dark:border-slate-800 animate-sheet-up max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto sm:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {editingSlot ? 'Edit Period' : 'Add Timetable Period'}
              </h3>
              <button
                type="button"
                onClick={() => setShowSlotModal(false)}
                className="tactile-btn p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Subject
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              >
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Day
              </label>
              <div className="grid grid-cols-6 gap-1.5">
                {COLLEGE_WEEK_DAYS.map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      playSound('tick');
                      setDayOfWeek(day);
                    }}
                    className={`tactile-btn py-2 rounded-xl text-xs font-bold border ${
                      dayOfWeek === day
                        ? 'bg-[#1E2A5E] dark:bg-indigo-600 text-white border-transparent'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {DAY_NAMES_SHORT[day]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Start Time
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  End Time
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Room (Optional)
                </label>
                <input
                  type="text"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  placeholder="LH-102"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Teacher Override
                </label>
                <input
                  type="text"
                  value={teacherOverride}
                  onChange={(e) => setTeacherOverride(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <label className="flex items-center justify-between pt-1 cursor-pointer">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Repeats weekly
              </span>
              <input
                type="checkbox"
                checked={repeatsWeekly}
                onChange={(e) => setRepeatsWeekly(e.target.checked)}
                className="w-4 h-4 accent-[#1E2A5E] dark:accent-indigo-500 rounded"
              />
            </label>

            {error && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {error}
              </p>
            )}

            <TactileButton
              type="button"
              sound="none"
              shimmer
              onClick={handleSaveSlot}
              className="w-full py-3 rounded-2xl hero-mesh text-white text-sm font-bold shadow-md"
            >
              {editingSlot ? 'Save Changes' : 'Add to Timetable'}
            </TactileButton>
          </div>
        </div>
      )}
    </div>
  );
};
