import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Download, Plus, Trash2, RotateCcw, CheckCircle2, AlertCircle, LogOut, TableProperties,
  Cloud, CloudOff, Loader2, Upload, FileJson, Users, Clock, CalendarCheck, Pencil
} from 'lucide-react';
import StoreCard from './components/StoreCard';
import DateRangePicker from './components/DateRangePicker';
import Login from './components/Login';
import PreviewExcel from './components/PreviewExcel';
import { INITIAL_STORES, DAYS, formatWeekLabel, getShiftDetails, getShiftHours, toLocalDateString, getWeekRange, isFullDayShift } from './utils/constants';
import { buildPattern } from './utils/format';
import { generateExcel } from './utils/excelExport';
import { loadState, saveState, getKey, clearKey } from './utils/storage';
import logoTiendasRojas from './Img/logo_tienda_rojas_horarios.png';

const DEFAULT_SHIFT = { type: 'mañana', start: 0, end: 6 };
const WEEKDAY_LABELS = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];

function buildInitialSchedule(stores) {
  const initial = {};
  stores.forEach(store => {
    initial[store.id] = {};
    store.people.forEach(person => {
      initial[store.id][person.id] = {};
      DAYS.forEach(day => {
        initial[store.id][person.id][day] = { ...DEFAULT_SHIFT };
      });
    });
  });
  return initial;
}

function normalizeSchedule(stores, schedule) {
  const next = {};
  stores.forEach(store => {
    next[store.id] = {};
    store.people.forEach(person => {
      next[store.id][person.id] = {};
      DAYS.forEach(day => {
        next[store.id][person.id][day] = schedule?.[store.id]?.[person.id]?.[day] || { ...DEFAULT_SHIFT };
      });
    });
  });
  return next;
}

function isValidDoc(doc) {
  return Boolean(doc) && Array.isArray(doc.stores) && Boolean(doc.schedule) && typeof doc.schedule === 'object';
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

function getWeekDays(startDate) {
  const base = new Date(`${startDate}T12:00:00`);
  if (Number.isNaN(base.getTime())) return [];
  const today = toLocalDateString(new Date());
  return Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    return {
      label: WEEKDAY_LABELS[d.getDay()],
      num: d.getDate(),
      isToday: toLocalDateString(d) === today
    };
  });
}

function Reveal({ children, delay = 0, className = '' }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.06 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setSettled(true), delay + 750);
    return () => clearTimeout(timer);
  }, [visible, delay]);

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: `${delay}ms`,
        ...(settled ? { transform: 'none' } : {})
      }}
      className={`reveal ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

function CountUp({ value }) {
  const [display, setDisplay] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    const from = fromRef.current;
    const to = value;
    const start = performance.now();
    const duration = 900;
    let raf;
    const tick = (t) => {
      const p = Math.min((t - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        fromRef.current = to;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <>{display}</>;
}

function Awning({ height = 'h-1.5' }) {
  return (
    <div
      className={height}
      style={{ backgroundImage: 'repeating-linear-gradient(90deg, #d50000 0 28px, #ffffff 28px 56px)' }}
    />
  );
}

function Toast({ toast }) {
  if (!toast) return null;
  const isError = toast.type === 'error';
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[110] pop-in">
      <div className={`flex items-center gap-2.5 pl-4 pr-6 py-3.5 rounded-full shadow-2xl text-sm font-bold ${isError ? 'bg-brand text-white' : 'bg-ink text-white'}`}>
        {isError ? <AlertCircle size={18} /> : <CheckCircle2 size={18} className="text-sun" />}
        {toast.message}
      </div>
    </div>
  );
}

function SyncBadge({ status, onForceSave }) {
  const config = {
    saving: { icon: <Loader2 size={12} strokeWidth={3} className="animate-spin" />, text: 'Guardando...', color: 'text-ink/50' },
    saved: { icon: <Cloud size={12} strokeWidth={3} />, text: 'Guardado en la nube', color: 'text-emerald-600' },
    error: { icon: <CloudOff size={12} strokeWidth={3} />, text: 'Error al guardar (reintentar)', color: 'text-brand' },
    local: { icon: <CloudOff size={12} strokeWidth={3} />, text: 'Solo en este dispositivo', color: 'text-amber-600' },
    idle: { icon: <Cloud size={12} strokeWidth={3} />, text: 'Cargando...', color: 'text-ink/40' }
  }[status] || { icon: null, text: '', color: '' };

  const clickable = status === 'error' || status === 'saving';

  return (
    <button
      type="button"
      onClick={clickable ? onForceSave : undefined}
      title={clickable ? 'Clic para guardar inmediatamente' : undefined}
      className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${config.color} ${clickable ? 'hover:underline cursor-pointer' : 'cursor-default'}`}
    >
      {config.icon}{config.text}
    </button>
  );
}

function StepCard({ number, title, children, allowOverflow = false }) {
  return (
    <div
      className={`group relative ${allowOverflow ? 'overflow-visible z-30' : 'overflow-hidden'} bg-white border border-ink/10 rounded-3xl p-6 flex flex-col gap-4 transition-shadow duration-300 hover:shadow-2xl hover:shadow-ink/10 hover:border-ink/20`}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
        <span className="absolute -right-2 -top-6 font-display text-[8rem] font-extrabold leading-none text-ink/[0.045] group-hover:text-brand/15 transition-colors duration-500">
          {number}
        </span>
      </div>
      <h3 className="relative font-display text-xl font-extrabold tracking-tight">{title}</h3>
      <div className="relative flex flex-col gap-4 flex-1">{children}</div>
    </div>
  );
}

function StatItem({ icon, label, value }) {
  return (
    <div className="group">
      <div className="flex items-center gap-2 text-ink/45 group-hover:text-brand transition-colors duration-300">
        {icon}
        <span className="text-[11px] font-bold uppercase tracking-[0.18em]">{label}</span>
      </div>
      <div className="mt-2 font-display text-5xl md:text-6xl font-extrabold tracking-tighter leading-none tabular-nums">
        <CountUp value={value} />
      </div>
    </div>
  );
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => getKey() !== '');
  const [stores, setStores] = useState(INITIAL_STORES);
  const [schedule, setSchedule] = useState(() => buildInitialSchedule(INITIAL_STORES));
  const [weekBatch, setWeekBatch] = useState([]);
  const [ready, setReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState('idle');

  const [startDate, setStartDate] = useState(() => getWeekRange(new Date()).start);
  const [endDate, setEndDate] = useState(() => getWeekRange(new Date()).end);

  const [isExporting, setIsExporting] = useState(false);
  const [showGlobalPreview, setShowGlobalPreview] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimeoutRef = useRef(null);
  const canSyncRef = useRef(false);
  const isFirstSyncRef = useRef(true);

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToast({ message, type });
    toastTimeoutRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => () => { if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current); }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    isFirstSyncRef.current = true;
    loadState().then(({ data, remote }) => {
      if (cancelled) return;
      if (isValidDoc(data)) {
        setStores(data.stores);
        setSchedule(normalizeSchedule(data.stores, data.schedule));
        setWeekBatch(Array.isArray(data.batch) ? data.batch : []);
        if (data.startDate && data.endDate) {
          setStartDate(data.startDate);
          setEndDate(data.endDate);
        }
      }
      canSyncRef.current = remote;
      setSyncStatus(remote ? 'saved' : 'local');
      setReady(true);
    });
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  const persistNow = useCallback(async () => {
    setSyncStatus(canSyncRef.current ? 'saving' : 'local');
    const ok = await saveState({ stores, schedule, batch: weekBatch, startDate, endDate }, canSyncRef.current);
    setSyncStatus(canSyncRef.current ? (ok ? 'saved' : 'error') : 'local');
  }, [stores, schedule, weekBatch, startDate, endDate]);

  useEffect(() => {
    if (!ready) return;
    if (isFirstSyncRef.current) {
      isFirstSyncRef.current = false;
      return;
    }
    setSyncStatus(canSyncRef.current ? 'saving' : 'local');
    const timer = setTimeout(() => {
      persistNow();
    }, 700);
    return () => clearTimeout(timer);
  }, [ready, persistNow]);

  if (!isAuthenticated) return <Login onLogin={() => setIsAuthenticated(true)} />;

  if (!ready) {
    return (
      <div translate="no" className="min-h-screen bg-paper flex flex-col">
        <Awning height="h-2" />
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <img src={logoTiendasRojas} alt="Horarios Tienda Rojas" className="h-20 w-auto object-contain float-slow" />
          <div className="flex items-center gap-2.5 text-ink/60 font-bold text-sm">
            <Loader2 size={18} strokeWidth={3} className="animate-spin text-brand" /> Cargando horarios...
          </div>
        </div>
      </div>
    );
  }

  const totalPeople = stores.reduce((sum, s) => sum + s.people.length, 0);
  const totalHours = stores.reduce((sum, s) => sum + s.people.reduce((acc, p) =>
    acc + DAYS.reduce((a, d) => a + getShiftHours(schedule[s.id]?.[p.id]?.[d]), 0), 0), 0);
  const weekDays = getWeekDays(startDate);

  const handleLogout = () => {
    clearKey();
    setReady(false);
    setIsAuthenticated(false);
  };

  const handleDateChange = (start, end) => { setStartDate(start); setEndDate(end); };

  const addPerson = (storeId, { name, role, color, pattern } = {}) => {
    const store = stores.find(s => s.id === storeId);
    if (!store) return;
    const newId = 'p' + Date.now();
    const finalName = (name || '').trim().toUpperCase() || `NUEVO ${store.people.length + 1}`;
    const finalRole = (role || '').trim().toUpperCase() || 'AUXILIAR';
    const finalColor = /^#[0-9a-fA-F]{6}$/.test(color || '') ? color : '#d50000';
    setStores(prev => prev.map(s => s.id === storeId ? {
      ...s,
      people: [...s.people, { id: newId, name: finalName, role: finalRole, color: finalColor }]
    } : s));
    setSchedule(prev => ({ ...prev, [storeId]: { ...prev[storeId], [newId]: buildPattern(pattern || 'manana') } }));
    showToast(`${finalName} (${finalRole}) agregado`);
  };

  const removePerson = (storeId, personId) => {
    setStores(prev => prev.map(store => store.id === storeId ? { ...store, people: store.people.filter(p => p.id !== personId) } : store));
    setSchedule(prev => {
      const nextStoreSchedule = { ...prev[storeId] };
      delete nextStoreSchedule[personId];
      return { ...prev, [storeId]: nextStoreSchedule };
    });
  };

  const updatePersonName = (storeId, personId, name) => {
    setStores(prev => prev.map(store => store.id === storeId ? { ...store, people: store.people.map(p => p.id === personId ? { ...p, name: name.toUpperCase() } : p) } : store));
  };

  const updatePersonRole = (storeId, personId, role) => {
    setStores(prev => prev.map(store => store.id === storeId ? { ...store, people: store.people.map(p => p.id === personId ? { ...p, role: role.toUpperCase() } : p) } : store));
  };

  const updatePersonColor = (storeId, personId, color) => {
    setStores(prev => prev.map(store => store.id === storeId ? { ...store, people: store.people.map(p => p.id === personId ? { ...p, color } : p) } : store));
  };

  const updateShift = (storeId, personId, daysArray, type, startVal, endVal, breakHourVal, start2Val, end2Val) => {
    setSchedule(prev => {
      let start;
      let end;
      let breakHour;
      let start2;
      let end2;

      if (type === 'personalizado') {
        const fromRest = startVal < 0;
        start = fromRest ? 0 : startVal;
        end = fromRest ? 6 : (endVal >= start ? endVal : start);
        if (isFullDayShift('personalizado', start, end)) {
          breakHour = Number.isInteger(breakHourVal) ? breakHourVal : 5;
        }
      } else if (type === 'partido') {
        const details = getShiftDetails('partido', startVal, endVal, undefined, start2Val, end2Val);
        start = details.start;
        end = details.end;
        start2 = details.start2;
        end2 = details.end2;
      } else {
        const details = getShiftDetails(type, undefined, undefined, breakHourVal);
        start = details.start;
        end = details.end;
        breakHour = details.breakHour;
      }

      const nextPersonSchedule = { ...prev[storeId][personId] };
      daysArray.forEach(d => {
        nextPersonSchedule[d] = {
          type,
          start,
          end,
          ...(Number.isInteger(breakHour) ? { breakHour } : {}),
          ...(type === 'partido' ? { start2, end2 } : {})
        };
      });
      return { ...prev, [storeId]: { ...prev[storeId], [personId]: nextPersonSchedule } };
    });
  };

  const applyPattern = (storeId, personId, patternId) => {
    setSchedule(prev => ({ ...prev, [storeId]: { ...prev[storeId], [personId]: buildPattern(patternId) } }));
    showToast('Plantilla aplicada');
  };

  const addWeekToBatch = () => {
    if (!startDate || !endDate) { showToast('Selecciona las fechas', 'error'); return; }
    const label = formatWeekLabel(startDate, endDate);
    const weekData = {
      label,
      startDateSnapshot: startDate,
      endDateSnapshot: endDate,
      storesSnapshot: JSON.parse(JSON.stringify(stores)),
      scheduleSnapshot: JSON.parse(JSON.stringify(schedule))
    };

    const exists = weekBatch.some(w => w.label === label);
    setWeekBatch(prev => {
      if (exists) {
        return prev.map(w => w.label === label ? weekData : w);
      }
      return [...prev, weekData];
    });
    showToast(exists ? 'Semana actualizada en la lista' : 'Semana guardada en la lista');
  };

  const handleLoadWeekFromBatch = (week) => {
    if (!week?.storesSnapshot || !week?.scheduleSnapshot) return;
    setStores(JSON.parse(JSON.stringify(week.storesSnapshot)));
    setSchedule(normalizeSchedule(week.storesSnapshot, JSON.parse(JSON.stringify(week.scheduleSnapshot))));
    if (week.startDateSnapshot) {
      const range = getWeekRange(new Date(`${week.startDateSnapshot}T12:00:00`));
      setStartDate(week.startDateSnapshot);
      setEndDate(week.endDateSnapshot || range.end);
    }
    showToast(`Semana "${week.label}" cargada para editar`);
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const saved = await generateExcel(weekBatch, formatWeekLabel(startDate, endDate), stores, schedule, startDate);
      if (saved) showToast('Excel exportado correctamente');
    } catch (e) {
      console.error(e);
      showToast('Error al exportar', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportJson = async () => {
    const jsonContent = JSON.stringify({ stores, schedule, batch: weekBatch, startDate, endDate }, null, 2);
    const blob = new Blob([jsonContent], { type: 'application/json' });
    const suggestedName = `respaldo_horarios_${toLocalDateString(new Date())}.json`;

    if (typeof window.showSaveFilePicker === 'function') {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName,
          types: [
            {
              description: 'Archivo de respaldo JSON (.json)',
              accept: {
                'application/json': ['.json']
              }
            }
          ]
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        showToast('Respaldo JSON guardado correctamente');
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
        console.error(err);
        showToast('Error al guardar el respaldo', 'error');
        return;
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = suggestedName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Respaldo JSON descargado');
  };

  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!isValidDoc(data)) throw new Error('invalid');
        setStores(data.stores);
        setSchedule(normalizeSchedule(data.stores, data.schedule));
        setWeekBatch(Array.isArray(data.batch) ? data.batch : []);
        if (data.startDate && data.endDate) {
          setStartDate(data.startDate);
          setEndDate(data.endDate);
        }
        showToast('Respaldo importado');
      } catch {
        showToast('Archivo JSON inválido', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleRemoveFromBatch = (index) => setWeekBatch(prev => prev.filter((_, idx) => idx !== index));
  const handleClearBatch = () => setWeekBatch([]);

  const handleResetApp = () => {
    if (window.confirm('¿Restaurar la app por completo? Se perderán todos los datos.')) {
      const currentRange = getWeekRange(new Date());
      setStores(INITIAL_STORES);
      setSchedule(buildInitialSchedule(INITIAL_STORES));
      setWeekBatch([]);
      setStartDate(currentRange.start);
      setEndDate(currentRange.end);
      showToast('App restaurada');
    }
  };

  return (
    <div translate="no" className="min-h-screen bg-paper text-ink font-sans">
      <header className="sticky top-0 z-40">
        <Awning />
        <div className="bg-paper/85 backdrop-blur-xl border-b border-ink/10">
          <div className="max-w-[1400px] mx-auto px-4 md:px-8 h-[72px] flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <img
                src={logoTiendasRojas}
                alt="Horarios Tienda Rojas"
                className="h-12 w-auto object-contain shrink-0 transition-transform duration-500 hover:rotate-[-4deg] hover:scale-105"
              />
              <div className="min-w-0">
                <h1 className="font-display font-extrabold leading-none truncate text-lg md:text-xl tracking-tight">
                  Horarios <span className="text-brand">Tiendas Rojas</span>
                </h1>
                <div className="mt-1">
                  <SyncBadge status={syncStatus} onForceSave={persistNow} />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setShowGlobalPreview(true)}
                className="group relative overflow-hidden bg-ink text-white px-5 h-11 rounded-full text-sm font-bold flex items-center gap-2 transition-transform duration-200 active:scale-95"
              >
                <span className="absolute inset-0 bg-brand translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-out" />
                <TableProperties size={17} strokeWidth={2.5} className="relative" />
                <span className="relative hidden sm:inline">Reporte global</span>
              </button>
              <button
                onClick={handleLogout}
                title="Cerrar sesión"
                className="w-11 h-11 rounded-full border border-ink/15 text-ink/60 hover:text-white hover:bg-ink hover:border-ink flex items-center justify-center transition-all duration-300 hover:rotate-6"
              >
                <LogOut size={18} strokeWidth={2.5} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto p-4 md:p-8 space-y-14 pb-24">
        <section className="pt-6 md:pt-10 grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-10 lg:gap-16 items-end">
          <div>
            <p className="slide-up flex items-center gap-3 text-xs font-bold uppercase tracking-[0.25em] text-brand">
              <span className="w-10 h-px bg-brand" />
              {getGreeting()}
            </p>
            <h2
              className="slide-up mt-5 font-display text-4xl sm:text-6xl xl:text-7xl font-extrabold tracking-tighter leading-[0.95] lowercase"
              style={{ animationDelay: '80ms' }}
            >
              {formatWeekLabel(startDate, endDate)}
            </h2>
            <p className="slide-up mt-5 max-w-xl text-base text-ink/60 font-medium leading-relaxed" style={{ animationDelay: '160ms' }}>
              Arma los turnos de cada tienda, guarda la semana en la lista y exporta todo a Excel.
            </p>

            <div className="mt-8 flex flex-wrap gap-2.5">
              {weekDays.map((d, i) => (
                <div
                  key={i}
                  className={`slide-up w-[68px] rounded-2xl px-3 py-3 text-center border transition-all duration-300 hover:-translate-y-1.5 ${
                    d.isToday
                      ? 'pulse-ring bg-brand text-white border-brand'
                      : 'bg-white border-ink/10 hover:border-ink/30'
                  }`}
                  style={{ animationDelay: `${240 + i * 70}ms` }}
                >
                  <div className={`text-[10px] font-bold tracking-[0.2em] ${d.isToday ? 'text-white/80' : 'text-ink/45'}`}>{d.label}</div>
                  <div className="font-display text-2xl font-extrabold leading-none mt-1.5">{d.num}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="slide-up grid grid-cols-3 lg:grid-cols-1 gap-6 lg:gap-8 lg:pl-12 lg:border-l border-ink/10" style={{ animationDelay: '200ms' }}>
            <StatItem icon={<Users size={15} strokeWidth={2.5} />} label="Personal" value={totalPeople} />
            <StatItem icon={<Clock size={15} strokeWidth={2.5} />} label="Horas" value={totalHours} />
            <StatItem icon={<CalendarCheck size={15} strokeWidth={2.5} />} label="Guardadas" value={weekBatch.length} />
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-5 relative z-30">
          <Reveal className="relative z-30">
            <StepCard number="01" title="Elige la semana" allowOverflow>
              <DateRangePicker startDate={startDate} endDate={endDate} onDateChange={handleDateChange} />
            </StepCard>
          </Reveal>
          <Reveal delay={120}>
            <StepCard number="02" title="Arma los horarios">
              <p className="text-sm font-medium text-ink/60 leading-relaxed">
                Toca cualquier día de la tabla para cambiar el turno (incluye turno partido). Toca el nombre de una persona para editar su rol o aplicar plantillas.
              </p>
            </StepCard>
          </Reveal>
          <Reveal delay={240}>
            <StepCard number="03" title="Guarda la semana">
              <p className="text-sm font-medium text-ink/60 leading-relaxed">
                Agrega la semana actual a la lista para exportarla después.
              </p>
              <button
                onClick={addWeekToBatch}
                className="group relative overflow-hidden mt-auto w-full bg-brand text-white px-5 h-12 rounded-full text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-brand/25 transition-transform duration-200 active:scale-95"
              >
                <span className="absolute inset-0 bg-ink translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-out" />
                <Plus size={18} strokeWidth={3} className="relative transition-transform duration-300 group-hover:rotate-90" />
                <span className="relative">Guardar en la lista</span>
              </button>
            </StepCard>
          </Reveal>
        </section>

        <div className="space-y-8">
          {stores.map((store, idx) => (
            <Reveal key={store.id} delay={idx * 80}>
              <StoreCard
                store={store}
                schedule={schedule}
                startDate={startDate}
                onAddPerson={addPerson}
                onRemovePerson={removePerson}
                onUpdatePersonName={updatePersonName}
                onUpdatePersonRole={updatePersonRole}
                onUpdatePersonColor={updatePersonColor}
                onUpdateShift={updateShift}
                onApplyPattern={applyPattern}
              />
            </Reveal>
          ))}
        </div>

        <Reveal>
          <section className="bg-white rounded-3xl border border-ink/10 p-6 md:p-10">
            <div className="flex justify-between items-start gap-4 mb-8">
              <div>
                <h3 className="font-display text-3xl font-extrabold tracking-tight">Semanas listas para exportar</h3>
                <p className="text-sm font-medium text-ink/55 mt-2">Cada semana se exporta como una hoja distinta en el Excel.</p>
              </div>
              <button
                onClick={handleResetApp}
                className="text-xs text-ink/45 hover:text-brand font-bold transition-colors flex items-center gap-1.5 shrink-0 px-3 py-2 rounded-full hover:bg-brand/10"
              >
                <RotateCcw size={14} strokeWidth={3} /> Reiniciar app
              </button>
            </div>

            <div className="mb-10">
              {weekBatch.length === 0 ? (
                <div className="text-ink/45 text-sm py-14 text-center rounded-2xl border-2 border-dashed border-ink/15 font-bold flex flex-col items-center gap-3">
                  <CalendarCheck size={30} strokeWidth={2} className="float-slow text-brand/60" />
                  Aún no hay semanas guardadas. Usa el paso 3 de arriba.
                </div>
              ) : (
                weekBatch.map((w, i) => (
                  <div
                    key={i}
                    className="slide-up group flex justify-between items-center gap-3 border-b border-ink/10 py-4 transition-all duration-300 hover:pl-3 hover:bg-paper/60"
                    style={{ animationDelay: `${i * 60}ms` }}
                  >
                    <span className="flex items-center gap-5 min-w-0">
                      <span className="font-display text-3xl font-extrabold text-brand w-10 tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                      <span className="truncate text-sm md:text-base font-bold">{w.label}</span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleLoadWeekFromBatch(w)}
                        title="Cargar semana para editar"
                        className="px-4 h-10 text-xs font-bold text-ink/70 hover:bg-ink hover:text-white rounded-full transition-colors flex items-center gap-1.5"
                      >
                        <Pencil size={15} strokeWidth={2.5} />
                        <span className="hidden sm:inline">Editar</span>
                      </button>
                      <button
                        onClick={() => handleRemoveFromBatch(i)}
                        title="Quitar de la lista"
                        className="w-10 h-10 flex items-center justify-center text-ink/40 hover:bg-brand hover:text-white rounded-full transition-colors"
                      >
                        <Trash2 size={17} strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap gap-3">
              <button
                onClick={handleExport}
                disabled={isExporting || weekBatch.length === 0}
                className="group relative overflow-hidden bg-ink disabled:bg-ink/10 disabled:text-ink/30 disabled:cursor-not-allowed text-white px-8 h-13 py-3.5 rounded-full text-sm font-bold flex items-center justify-center gap-2 transition-transform duration-200 active:scale-95"
              >
                <span className="absolute inset-0 bg-brand translate-y-full group-hover:group-enabled:translate-y-0 transition-transform duration-500 ease-out" />
                <Download size={18} strokeWidth={3} className="relative transition-transform duration-300 group-hover:group-enabled:translate-y-0.5" />
                <span className="relative">{isExporting ? 'Procesando...' : 'Exportar a Excel'}</span>
              </button>
              <button
                onClick={handleClearBatch}
                disabled={weekBatch.length === 0}
                className="border border-ink/20 text-ink/70 hover:bg-ink hover:text-white hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-ink/70 px-6 py-3.5 rounded-full text-sm font-bold transition-all active:scale-95"
              >
                Vaciar lista
              </button>
              <div className="flex gap-3 sm:ml-auto">
                <button
                  onClick={handleExportJson}
                  className="flex-1 border border-ink/20 text-ink/70 hover:bg-ink hover:text-white hover:border-ink px-5 py-3.5 rounded-full text-sm font-bold flex items-center justify-center gap-2 transition-all active:scale-95"
                >
                  <FileJson size={18} strokeWidth={2.5} /> Respaldo JSON
                </button>
                <label className="flex-1 border border-ink/20 text-ink/70 hover:bg-ink hover:text-white hover:border-ink px-5 py-3.5 rounded-full text-sm font-bold flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer">
                  <Upload size={18} strokeWidth={2.5} /> Importar JSON
                  <input type="file" accept="application/json,.json" onChange={handleImportJson} className="hidden" />
                </label>
              </div>
            </div>
          </section>
        </Reveal>
      </main>

      <PreviewExcel isOpen={showGlobalPreview} onClose={() => setShowGlobalPreview(false)} stores={stores} schedule={schedule} startDate={startDate} />
      <Toast toast={toast} />
    </div>
  );
}