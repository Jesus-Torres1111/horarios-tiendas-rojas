import { useState, useRef, useEffect } from 'react';
import { X, Check, Clock, Sparkles, Coffee, Split, Briefcase, ChevronDown } from 'lucide-react';
import {
  DAYS, HOURS, SHIFT_TYPES, BREAK_OPTIONS, WORKER_ROLES, SPLIT_PRESETS,
  getShiftDetails, getShiftHours, isFullDayShift, getBreakMeta
} from '../utils/constants';
import { SHORT_DAYS, SHIFT_NAMES, PATTERNS, PATTERN_ICONS, hourLabel, rangeLabel } from '../utils/format';
import HourBar from './HourBar';

const WEEKDAYS = DAYS.slice(0, 5);
const WEEKEND = DAYS.slice(5);

function SectionTitle({ number, children, action }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2.5">
        {number && (
          <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-black flex items-center justify-center">{number}</span>
        )}
        <h4 className="text-[11px] font-black text-slate-500 uppercase tracking-widest">{children}</h4>
      </div>
      {action}
    </div>
  );
}

export default function ShiftModal({
  isOpen, onClose, personName, personRole, personColor, day, currentShift, onSave, isBulk,
  onUpdateName, onUpdateRole, onUpdateColor, onApplyPattern
}) {
  const [selectedDays, setSelectedDays] = useState(isBulk ? [...DAYS] : [day]);
  const [localShift, setLocalShift] = useState(() => {
    const shift = { ...currentShift };
    if (shift.type === 'personalizado' && shift.start < 0) {
      shift.start = 0;
      shift.end = 6;
    }
    if (shift.type === 'partido') {
      const details = getShiftDetails('partido', shift.start, shift.end, undefined, shift.start2, shift.end2);
      Object.assign(shift, details);
    }
    if (isFullDayShift(shift.type, shift.start, shift.end) && !Number.isInteger(shift.breakHour)) {
      shift.breakHour = 5;
    }
    return shift;
  });
  const [localName, setLocalName] = useState(personName);
  const [localRole, setLocalRole] = useState(personRole || 'AUXILIAR');
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [localColor, setLocalColor] = useState(personColor);
  const [picking, setPicking] = useState('start');
  const [shiftTouched, setShiftTouched] = useState(false);
  const roleDropdownRef = useRef(null);

  useEffect(() => {
    if (!roleMenuOpen) return;
    const handleOutside = (e) => {
      if (roleDropdownRef.current && !roleDropdownRef.current.contains(e.target)) {
        setRoleMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [roleMenuOpen]);

  if (!isOpen) return null;

  const isCustom = localShift.type === 'personalizado';
  const isSplit = localShift.type === 'partido';
  const hasLunchBreak = isFullDayShift(localShift.type, localShift.start, localShift.end);
  const willSaveShift = !isBulk || shiftTouched;
  const totalHours = getShiftHours(localShift);

  const toggleDay = (d) => {
    setSelectedDays(prev => {
      if (prev.includes(d)) return prev.length > 1 ? prev.filter(x => x !== d) : prev;
      return [...prev, d];
    });
  };

  const selectDays = (list) => setSelectedDays([...list]);

  const selectType = (id) => {
    setShiftTouched(true);
    setPicking('start');
    setLocalShift(prev => {
      if (id === 'personalizado') {
        const valid = prev.start >= 0 && prev.end >= prev.start;
        const start = valid ? prev.start : 0;
        const end = valid ? prev.end : 6;
        const full = isFullDayShift('personalizado', start, end);
        return {
          type: id,
          start,
          end,
          ...(full ? { breakHour: Number.isInteger(prev.breakHour) ? prev.breakHour : 5 } : {})
        };
      }
      if (id === 'partido') {
        const details = getShiftDetails('partido', prev.start, prev.end, undefined, prev.start2, prev.end2);
        return { ...details, type: 'partido' };
      }
      const details = getShiftDetails(id, undefined, undefined, prev.breakHour);
      return { ...details, type: id };
    });
  };

  const pickHour = (i) => {
    setShiftTouched(true);
    setLocalShift(prev => {
      let nextStart;
      let nextEnd;
      if (picking === 'start') {
        nextStart = i;
        nextEnd = i;
      } else if (i < prev.start) {
        nextStart = i;
        nextEnd = prev.start;
      } else {
        nextStart = prev.start;
        nextEnd = i;
      }
      const full = isFullDayShift('personalizado', nextStart, nextEnd);
      return {
        ...prev,
        start: nextStart,
        end: nextEnd,
        breakHour: full ? (Number.isInteger(prev.breakHour) ? prev.breakHour : 5) : undefined
      };
    });
    setPicking(p => (p === 'start' ? 'end' : 'start'));
  };

  const updateSplitBlock = (field, rawVal) => {
    const val = parseInt(rawVal, 10);
    setShiftTouched(true);
    setLocalShift(prev => {
      let start = prev.start ?? 0;
      let end = prev.end ?? 3;
      let start2 = prev.start2 ?? 10;
      let end2 = prev.end2 ?? 13;

      if (field === 'start') {
        start = Math.min(val, 11);
        if (end < start) end = start;
        if (start2 <= end) start2 = Math.min(13, end + 1);
        if (end2 < start2) end2 = start2;
      } else if (field === 'end') {
        end = Math.min(Math.max(val, start), 12);
        if (start2 <= end) start2 = Math.min(13, end + 1);
        if (end2 < start2) end2 = start2;
      } else if (field === 'start2') {
        start2 = Math.max(val, end + 1);
        if (end2 < start2) end2 = start2;
      } else if (field === 'end2') {
        end2 = Math.max(val, start2);
      }

      return { ...prev, type: 'partido', start, end, start2, end2 };
    });
  };

  const applySplitPreset = (preset) => {
    setShiftTouched(true);
    setLocalShift({
      type: 'partido',
      start: preset.start,
      end: preset.end,
      start2: preset.start2,
      end2: preset.end2
    });
  };

  const selectBreakHour = (breakIndex) => {
    setShiftTouched(true);
    setLocalShift(prev => ({ ...prev, breakHour: breakIndex }));
  };

  const saveIdentity = () => {
    const cleanName = localName.trim();
    const cleanRole = localRole.trim().toUpperCase();
    if (cleanName && cleanName !== personName) onUpdateName(cleanName);
    if (cleanRole && cleanRole !== (personRole || '') && onUpdateRole) onUpdateRole(cleanRole);
    if (localColor !== personColor) onUpdateColor(localColor);
  };

  const handleConfirm = () => {
    if (willSaveShift) {
      onSave(
        localShift.type,
        localShift.start,
        localShift.end,
        selectedDays,
        hasLunchBreak ? (localShift.breakHour ?? 5) : undefined,
        isSplit ? localShift.start2 : undefined,
        isSplit ? localShift.end2 : undefined
      );
    }
    saveIdentity();
    onClose();
  };

  const handlePattern = (patternId) => {
    onApplyPattern(patternId);
    saveIdentity();
    onClose();
  };

  const breakSummary = hasLunchBreak ? ` · Refrig. ${getBreakMeta(localShift.breakHour).short}` : '';
  const summary = willSaveShift
    ? `${selectedDays.length} ${selectedDays.length === 1 ? 'día' : 'días'} · ${SHIFT_NAMES[localShift.type]} · ${rangeLabel(localShift)}${breakSummary}${totalHours > 0 ? ` · ${totalHours} h` : ''}`
    : 'Solo se guardarán los datos del empleado';

  const block1Hours = isSplit ? (localShift.end - localShift.start + 1) : 0;
  const block2Hours = isSplit ? (localShift.end2 - localShift.start2 + 1) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm sm:p-4 fade-in">
      <div className="bg-white w-full sm:max-w-xl rounded-t-[28px] sm:rounded-[28px] max-h-[94vh] flex flex-col overflow-hidden shadow-2xl pop-in">
        <div className="px-5 sm:px-6 py-4 sm:py-5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <label className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-full shadow-md shrink-0 cursor-pointer overflow-hidden ring-4 ring-slate-100" style={{ backgroundColor: localColor }}>
              <input type="color" value={localColor} onChange={(e) => setLocalColor(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
            </label>
            <div className="min-w-0 flex-1">
              <input
                type="text"
                value={localName}
                onChange={(e) => setLocalName(e.target.value.toUpperCase())}
                placeholder="Nombre"
                maxLength={20}
                className="font-black text-slate-900 text-base sm:text-lg bg-transparent border-b-2 border-dashed border-slate-200 focus:border-[#d50000] outline-none w-full max-w-[220px] transition-colors uppercase"
              />

              <div ref={roleDropdownRef} className="relative mt-1.5 inline-block">
                <button
                  type="button"
                  onClick={() => setRoleMenuOpen(v => !v)}
                  className="inline-flex items-center gap-2 text-[11px] font-black text-slate-700 hover:text-[#d50000] uppercase tracking-wider bg-slate-100 hover:bg-red-50 border border-slate-200/80 hover:border-red-200 px-3 py-1 rounded-lg transition-colors"
                >
                  <Briefcase size={12} className="text-slate-400 shrink-0" strokeWidth={2.5} />
                  <span>{localRole || 'ELEGIR ROL'}</span>
                  <ChevronDown size={13} strokeWidth={3} className={`text-slate-400 transition-transform duration-200 ${roleMenuOpen ? 'rotate-180 text-[#d50000]' : ''}`} />
                </button>

                {roleMenuOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-56 bg-white rounded-2xl shadow-2xl border border-slate-200 p-1.5 z-50 pop-in">
                    <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-slate-400">
                      Seleccionar puesto
                    </div>
                    <div className="space-y-0.5">
                      {WORKER_ROLES.map(r => {
                        const active = localRole === r;
                        return (
                          <button
                            key={r}
                            type="button"
                            onClick={() => {
                              setLocalRole(r);
                              setRoleMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-black uppercase transition-colors ${
                              active
                                ? 'bg-red-50 text-[#d50000]'
                                : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <span>{r}</span>
                            {active && <Check size={14} strokeWidth={3} className="text-[#d50000]" />}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-1.5 pt-1.5 border-t border-slate-100 px-1.5 pb-1">
                      <input
                        type="text"
                        value={localRole}
                        onChange={(e) => setLocalRole(e.target.value.toUpperCase())}
                        onKeyDown={(e) => { if (e.key === 'Enter') setRoleMenuOpen(false); }}
                        placeholder="Otro puesto..."
                        maxLength={24}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-black uppercase text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#d50000] focus:bg-white"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Cerrar"
            className="p-2 rounded-full bg-slate-50 border border-slate-100 text-slate-400 hover:text-[#d50000] hover:bg-red-50 transition-colors shrink-0 self-start"
          >
            <X size={18} strokeWidth={3} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-6 sm:space-y-7 bg-white">
          {isBulk && onApplyPattern && (
            <div>
              <SectionTitle>
                <span className="inline-flex items-center gap-1.5"><Sparkles size={13} strokeWidth={3} className="text-[#d50000]" /> Plantillas rápidas</span>
              </SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PATTERNS.map(p => {
                  const Icon = PATTERN_ICONS[p.id];
                  return (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => handlePattern(p.id)}
                      className="flex items-center gap-3 p-3 rounded-2xl border-2 border-slate-100 hover:border-[#d50000] hover:bg-red-50/40 text-left transition-all active:scale-[0.98]"
                    >
                      <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                        <Icon size={16} strokeWidth={2.5} />
                      </div>
                      <span className="text-xs font-black text-slate-700 leading-tight">{p.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] font-semibold text-slate-400 mt-2">Reemplaza los 7 días de esta persona.</p>
            </div>
          )}

          <div>
            <SectionTitle
              number={1}
              action={
                <div className="flex gap-2.5 sm:gap-3">
                  <button type="button" onClick={() => selectDays(WEEKDAYS)} className="text-[10px] font-black text-[#d50000] hover:underline uppercase tracking-wider">Lun–Vie</button>
                  <button type="button" onClick={() => selectDays(WEEKEND)} className="text-[10px] font-black text-[#d50000] hover:underline uppercase tracking-wider">Fin de semana</button>
                  <button type="button" onClick={() => selectDays(DAYS)} className="text-[10px] font-black text-[#d50000] hover:underline uppercase tracking-wider">Todos</button>
                </div>
              }
            >
              ¿Qué días cambiar?
            </SectionTitle>
            <div className="grid grid-cols-7 gap-1.5">
              {DAYS.map(d => {
                const isSel = selectedDays.includes(d);
                return (
                  <button
                    type="button"
                    key={d}
                    onClick={() => toggleDay(d)}
                    className={`py-2.5 sm:py-3 rounded-xl text-[11px] font-black border-2 transition-all active:scale-95 ${isSel ? 'bg-slate-900 border-slate-900 text-white shadow-sm' : 'bg-white border-slate-200 text-slate-400 hover:border-slate-300'}`}
                  >
                    {SHORT_DAYS[d]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <SectionTitle number={2}>Elige el turno</SectionTitle>
            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              {SHIFT_TYPES.map(opt => {
                const selected = localShift.type === opt.id;
                const Icon = opt.icon;
                const preview = opt.id === 'personalizado'
                  ? (isCustom ? localShift : { type: 'personalizado', start: -1, end: -1 })
                  : opt.id === 'partido'
                    ? (isSplit ? localShift : { type: 'partido', start: 0, end: 3, start2: 10, end2: 13 })
                    : { type: opt.id };
                const rangeText = opt.id === 'descansa'
                  ? 'Día libre'
                  : opt.id === 'vacaciones'
                    ? 'De vacaciones'
                    : opt.id === 'sin_turno'
                      ? 'No labora'
                      : opt.id === 'personalizado' && !isCustom
                        ? 'Tú eliges las horas'
                        : rangeLabel(preview);
                return (
                  <button
                    type="button"
                    key={opt.id}
                    onClick={() => selectType(opt.id)}
                    className={`p-3 sm:p-3.5 rounded-2xl border-2 text-left transition-all active:scale-[0.97] flex flex-col gap-2 ${selected ? 'border-[#d50000] bg-red-50/50 shadow-md ring-1 ring-[#d50000]' : 'border-slate-100 bg-white hover:border-slate-300'}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                        <Icon size={16} strokeWidth={2.5} className={`shrink-0 ${selected ? 'text-[#d50000]' : 'text-slate-400'}`} />
                        <span className={`font-black text-[11px] sm:text-xs uppercase truncate ${selected ? 'text-slate-900' : 'text-slate-600'}`}>{opt.label}</span>
                      </div>
                      {selected && <Check size={15} strokeWidth={3} className="text-[#d50000] shrink-0" />}
                    </div>
                    <div className={`text-[10px] sm:text-[11px] font-bold truncate ${selected ? 'text-[#d50000]' : 'text-slate-400'}`}>{rangeText}</div>
                    <HourBar sched={preview} onLightBg />
                  </button>
                );
              })}
            </div>
          </div>

          {isSplit && (
            <div className="fade-in">
              <SectionTitle number={3}>
                <span className="inline-flex items-center gap-1.5 text-indigo-700">
                  <Split size={13} strokeWidth={3} /> Configurar turno partido (2 bloques)
                </span>
              </SectionTitle>
              <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-4 space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {SPLIT_PRESETS.map(preset => {
                    const isPresetActive =
                      localShift.start === preset.start &&
                      localShift.end === preset.end &&
                      localShift.start2 === preset.start2 &&
                      localShift.end2 === preset.end2;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => applySplitPreset(preset)}
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black border transition-all ${
                          isPresetActive
                            ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                            : 'bg-white border-indigo-200 text-indigo-800 hover:border-indigo-400'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Bloque 1 */}
                  <div className="bg-white rounded-xl border border-indigo-100 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600">Bloque 1 (Mañana)</span>
                      <span className="text-[11px] font-black text-slate-700">{block1Hours} h</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1">Entra</label>
                        <select
                          value={localShift.start}
                          onChange={(e) => updateSplitBlock('start', e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-black text-slate-800 bg-slate-50 focus:border-indigo-500 outline-none"
                        >
                          {HOURS.slice(0, 12).map((_, idx) => (
                            <option key={idx} value={idx}>{hourLabel(idx, 'start')}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1">Sale</label>
                        <select
                          value={localShift.end}
                          onChange={(e) => updateSplitBlock('end', e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-black text-slate-800 bg-slate-50 focus:border-indigo-500 outline-none"
                        >
                          {HOURS.slice(0, 13).map((_, idx) => (
                            <option key={idx} value={idx} disabled={idx < localShift.start}>
                              {hourLabel(idx, 'end')}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Bloque 2 */}
                  <div className="bg-white rounded-xl border border-indigo-100 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600">Bloque 2 (Tarde/Noche)</span>
                      <span className="text-[11px] font-black text-slate-700">{block2Hours} h</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1">Entra</label>
                        <select
                          value={localShift.start2}
                          onChange={(e) => updateSplitBlock('start2', e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-black text-slate-800 bg-slate-50 focus:border-indigo-500 outline-none"
                        >
                          {HOURS.map((_, idx) => (
                            <option key={idx} value={idx} disabled={idx <= localShift.end}>
                              {hourLabel(idx, 'start')}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1">Sale</label>
                        <select
                          value={localShift.end2}
                          onChange={(e) => updateSplitBlock('end2', e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-black text-slate-800 bg-slate-50 focus:border-indigo-500 outline-none"
                        >
                          {HOURS.map((_, idx) => (
                            <option key={idx} value={idx} disabled={idx < localShift.start2}>
                              {hourLabel(idx, 'end')}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-white border border-indigo-100 px-4 py-2.5">
                  <span className="text-xs font-bold text-slate-600">{rangeLabel(localShift)}</span>
                  <span className="text-xs font-black text-indigo-700">Total: {totalHours} h</span>
                </div>
              </div>
            </div>
          )}

          {isCustom && (
            <div className="fade-in">
              <SectionTitle number={3}>
                <span className="inline-flex items-center gap-1.5"><Clock size={13} strokeWidth={3} /> Horas de trabajo</span>
              </SectionTitle>
              <div className="rounded-2xl bg-violet-50/60 border border-violet-100 p-4">
                <p className="text-xs font-bold text-violet-700 mb-3">
                  {picking === 'start' ? 'Paso 1: toca la hora en que entra' : 'Paso 2: toca la última hora que trabaja'}
                </p>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                  {HOURS.map((_, i) => {
                    const inRange = i >= localShift.start && i <= localShift.end;
                    const isEdge = i === localShift.start || i === localShift.end;
                    return (
                      <button
                        type="button"
                        key={i}
                        onClick={() => pickHour(i)}
                        className={`py-2.5 rounded-lg border-2 text-[11px] font-black transition-all active:scale-95 ${isEdge ? 'bg-violet-600 border-violet-600 text-white shadow-sm' : inRange ? 'bg-violet-100 border-violet-200 text-violet-800' : 'bg-white border-slate-200 text-slate-500 hover:border-violet-300'}`}
                      >
                        {hourLabel(i, 'start').replace(':00', '')}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 flex items-center justify-between rounded-xl bg-white border border-violet-100 px-4 py-3">
                  <div className="text-xs font-bold text-slate-500">
                    Entra <span className="text-slate-900 font-black">{hourLabel(localShift.start, 'start')}</span>
                    <span className="mx-2 text-slate-300">→</span>
                    Sale <span className="text-slate-900 font-black">{hourLabel(localShift.end, 'end')}</span>
                  </div>
                  <span className="text-xs font-black text-violet-700">{totalHours} h</span>
                </div>
              </div>
            </div>
          )}

          {hasLunchBreak && (
            <div className="fade-in">
              <SectionTitle number={isCustom ? 4 : 3}>
                <span className="inline-flex items-center gap-1.5"><Coffee size={13} strokeWidth={3} className="text-amber-600" /> Hora de refrigerio (1h descontada)</span>
              </SectionTitle>
              <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-4 space-y-3">
                <p className="text-xs font-bold text-amber-900">
                  Jornada completa detectada ({totalHours} h efectivas). Elige la hora de almuerzo:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {BREAK_OPTIONS.map(opt => {
                    const active = (localShift.breakHour ?? 5) === opt.index;
                    return (
                      <button
                        key={opt.index}
                        type="button"
                        onClick={() => selectBreakHour(opt.index)}
                        className={`px-3.5 py-2.5 rounded-xl border-2 text-xs font-black transition-all flex items-center justify-between ${active ? 'bg-amber-600 border-amber-600 text-white shadow-sm' : 'bg-white border-amber-200 text-amber-900 hover:border-amber-400'}`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check size={14} strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/60 shrink-0">
          <p className="text-[11px] font-bold text-slate-500 mb-3 truncate">{summary}</p>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-3.5 rounded-xl border border-slate-200 bg-white text-slate-600 font-bold text-sm hover:bg-slate-50 transition-colors">
              Cancelar
            </button>
            <button type="button" onClick={handleConfirm} className="flex-[2] py-3.5 rounded-xl bg-[#d50000] hover:bg-red-700 text-white font-bold text-sm shadow-md shadow-red-600/20 transition-all active:scale-[0.98]">
              Guardar cambios
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}