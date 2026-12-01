import { useState, useEffect } from 'react';
import { ArrowRight, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { verifyPassword, setKey } from '../utils/storage';
import logoTiendasRojas from '../Img/logo_tienda_rojas_horarios.png';

const START_HOUR = 6;
const END_HOUR = 22;
const SPAN = END_HOUR - START_HOUR;
const TICKS = [6, 10, 14, 18, 22];

const ROWS = [
  { name: 'ANA', role: 'Cajera', blocks: [{ from: 6, to: 14, kind: 'm' }] },
  { name: 'LUIS', role: 'Gondolero', blocks: [{ from: 14, to: 22, kind: 't' }] },
  { name: 'ROSA', role: 'Encargada', blocks: [{ from: 6, to: 10, kind: 'p' }, { from: 16, to: 20, kind: 'p' }] },
  { name: 'JOSÉ', role: 'Cajero', blocks: [{ from: 8, to: 18, kind: 'm' }] }
];

const BLOCK_STYLE = {
  m: 'bg-white text-brand',
  t: 'bg-ink text-white',
  p: 'bg-sun text-ink'
};

const TICKER = ['Mañana', 'Tarde', 'Partido', 'Descanso', 'Multi-tienda', 'Excel al instante'];

const pad = (n) => String(n).padStart(2, '0');

function getGreeting(date) {
  const h = date.getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

function Awning() {
  return (
    <div className="absolute top-0 inset-x-0 h-8 flex overflow-hidden pointer-events-none z-20">
      {Array.from({ length: 56 }).map((_, i) => (
        <div
          key={i}
          className={`wave w-9 h-7 shrink-0 rounded-b-full ${i % 2 === 0 ? 'bg-white' : 'bg-[#8f0000]'}`}
          style={{ animationDelay: `${i * 90}ms` }}
        />
      ))}
    </div>
  );
}

export default function Login({ onLogin }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg('');

    const result = await verifyPassword(password);

    if (result === 'ok') {
      setKey(password);
      onLogin();
      return;
    }

    if (result === 'offline' && import.meta.env.DEV) {
      setKey(password);
      onLogin();
      return;
    }

    setErrorMsg(
      result === 'offline'
        ? 'No se pudo conectar con el servidor de autenticación'
        : 'Contraseña incorrecta'
    );
    setShakeKey(k => k + 1);
    setPassword('');
    setIsLoading(false);
  };

  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  const hoursNow = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  const markerPct = Math.min(100, Math.max(0, ((hoursNow - START_HOUR) / SPAN) * 100));
  const dateLabel = now.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] font-sans text-ink">
      <aside
        onMouseMove={handleMove}
        className="relative overflow-hidden bg-brand text-white flex flex-col justify-between lg:h-full"
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(520px circle at var(--mx, 40%) var(--my, 30%), rgba(255,255,255,0.16), transparent 60%)' }}
        />
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.07]"
          style={{
            backgroundImage: 'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
            backgroundSize: '64px 64px'
          }}
        />
        <Awning />

        <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-center gap-8 xl:gap-11 px-6 sm:px-10 xl:px-14 pt-12 pb-6 lg:pt-14 lg:pb-6">
          <div className="slide-up flex flex-col items-center text-center">
            <span className="inline-block first-letter:uppercase text-[11px] font-bold tracking-[0.25em] uppercase text-white/75">
              {dateLabel}
            </span>
            <div className="mt-2 flex items-start justify-center font-display font-extrabold leading-[0.85] tracking-tighter tabular-nums text-[4rem] sm:text-[6.8rem] xl:text-[8.4rem]">
              <span>{pad(now.getHours())}</span>
              <span className="blink">:</span>
              <span>{pad(now.getMinutes())}</span>
              <span className="ml-2 mt-1.5 sm:mt-3 text-xl sm:text-3xl xl:text-4xl text-sun">{pad(now.getSeconds())}</span>
            </div>
          </div>

          <div className="hidden lg:block w-full slide-up" style={{ animationDelay: '150ms' }}>
            <div className="flex items-end justify-between mb-3">
              <h2 className="font-display text-xl xl:text-2xl font-extrabold tracking-tight">Turnos de hoy</h2>
              <div className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-widest text-white/70">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-white" />Mañana</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-ink" />Tarde</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-sun" />Partido</span>
              </div>
            </div>

            <div className="relative">
              <div className="grid grid-cols-[84px_1fr] mb-1.5">
                <span />
                <div className="relative h-4">
                  {TICKS.map(t => (
                    <span
                      key={t}
                      className="absolute -translate-x-1/2 text-[10px] font-bold tracking-widest text-white/60"
                      style={{ left: `${((t - START_HOUR) / SPAN) * 100}%` }}
                    >
                      {pad(t)}h
                    </span>
                  ))}
                </div>
              </div>

              {ROWS.map((row, ri) => (
                <div key={row.name} className="grid grid-cols-[84px_1fr] items-center border-t border-white/20 py-1.5 xl:py-2">
                  <div>
                    <div className="text-xs xl:text-sm font-extrabold leading-none">{row.name}</div>
                    <div className="text-[10px] xl:text-[11px] text-white/60 font-semibold mt-0.5">{row.role}</div>
                  </div>
                  <div className="relative h-7 xl:h-8">
                    {row.blocks.map((b, bi) => (
                      <div
                        key={bi}
                        className={`grow-x absolute top-0 h-full flex items-center px-2.5 text-[11px] font-extrabold tracking-wider ${BLOCK_STYLE[b.kind]}`}
                        style={{
                          left: `${((b.from - START_HOUR) / SPAN) * 100}%`,
                          width: `${((b.to - b.from) / SPAN) * 100}%`,
                          animationDelay: `${500 + ri * 160 + bi * 120}ms`
                        }}
                      >
                        {pad(b.from)}–{pad(b.to)}
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div className="absolute top-5 bottom-0 left-[84px] right-0 pointer-events-none">
                <div
                  className="marker-drop absolute top-0 bottom-0 w-px bg-sun transition-[left] duration-1000 ease-linear"
                  style={{ left: `${markerPct}%` }}
                >
                  <span className="pulse-ring absolute -top-1.5 -left-[5px] w-[11px] h-[11px] rounded-full bg-sun" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 hidden lg:block shrink-0 border-t border-white/25 overflow-hidden py-2.5 xl:py-3 bg-black/10">
          <div className="marquee">
            {[0, 1].map(copy => (
              <div key={copy} className="flex items-center shrink-0">
                {TICKER.map(word => (
                  <div key={`${copy}-${word}`} className="flex items-center shrink-0">
                    <span className="font-display text-lg xl:text-xl font-extrabold uppercase tracking-tight text-white/90">{word}</span>
                    <span className="mx-7 inline-block w-2 h-2 rotate-45 bg-sun" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </aside>

      <main className="relative bg-paper flex flex-col justify-between flex-1 lg:h-full px-6 sm:px-12 xl:px-20 py-5 xl:py-6">
        <div className="flex-1 flex items-center my-auto">
          <div className="w-full max-w-md mx-auto py-3">
            <div className="slide-up mb-6 xl:mb-8 flex justify-center">
              <img
                src={logoTiendasRojas}
                alt="Horarios Tienda Rojas"
                className="h-24 sm:h-28 xl:h-32 w-auto object-contain drop-shadow-sm transition-transform duration-300 hover:scale-105"
              />
            </div>

            <p className="slide-up flex items-center gap-3 text-xs font-bold uppercase tracking-[0.25em] text-brand" style={{ animationDelay: '100ms' }}>
              <span className="w-10 h-px bg-brand" />
              Panel de administración
            </p>

            <h1 className="slide-up mt-2.5 xl:mt-3 font-display text-4xl sm:text-5xl xl:text-6xl font-extrabold tracking-tighter leading-[0.95]" style={{ animationDelay: '180ms' }}>
              {getGreeting(now)}<span className="text-brand">.</span>
            </h1>
            <p className="slide-up mt-2.5 xl:mt-3 text-sm sm:text-base text-ink/60 font-medium leading-relaxed" style={{ animationDelay: '260ms' }}>
              Ingresa tu clave para abrir los horarios de tus tiendas.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 xl:mt-8 slide-up" style={{ animationDelay: '340ms' }}>
              <div key={shakeKey} className={shakeKey > 0 && errorMsg ? 'shake' : ''}>
                <label htmlFor="access-key" className="block text-[11px] font-bold uppercase tracking-[0.22em] text-ink/50">
                  Clave de acceso
                </label>
                <div className="group relative mt-1.5">
                  <input
                    id="access-key"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setErrorMsg(''); }}
                    placeholder="••••••••"
                    autoFocus
                    autoComplete="current-password"
                    className="w-full bg-transparent pt-1.5 pb-3 pr-12 text-2xl font-bold tracking-wide text-ink placeholder-ink/20 focus:outline-none border-b-2 border-ink/15"
                  />
                  <span
                    className={`absolute left-0 -bottom-[2px] h-[2px] w-full origin-left transition-transform duration-500 ease-out ${
                      errorMsg ? 'bg-brand scale-x-100' : 'bg-brand scale-x-0 group-focus-within:scale-x-100'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    tabIndex={-1}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="absolute right-0 top-1/2 -translate-y-1/2 p-2 text-ink/40 hover:text-brand transition-colors"
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>

                {errorMsg && (
                  <div className="mt-2.5 flex items-start gap-2 text-brand text-xs sm:text-sm font-bold fade-in">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading || password.length === 0}
                className="group relative mt-6 xl:mt-7 w-full h-14 overflow-hidden rounded-full bg-ink text-white disabled:bg-ink/10 disabled:text-ink/30 flex items-center justify-between pl-7 pr-2 cursor-pointer disabled:cursor-not-allowed transition-transform duration-200 active:scale-[0.98]"
              >
                <span className="absolute inset-0 bg-brand translate-y-full group-hover:group-enabled:translate-y-0 transition-transform duration-500 ease-out" />
                <span className="relative text-base font-bold tracking-wide">
                  {isLoading ? 'Verificando acceso' : 'Ingresar al sistema'}
                </span>
                <span className="relative w-10 h-10 rounded-full bg-white/15 group-disabled:bg-ink/10 flex items-center justify-center">
                  {isLoading ? (
                    <Loader2 size={20} strokeWidth={2.5} className="animate-spin" />
                  ) : (
                    <ArrowRight size={20} strokeWidth={2.5} className="transition-transform duration-300 group-hover:group-enabled:translate-x-1 group-hover:group-enabled:-rotate-45" />
                  )}
                </span>
              </button>
            </form>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-ink/40 shrink-0 pt-2">
          <span>Tiendas Rojas EIRL</span>
          <span>Acceso restringido</span>
        </div>
      </main>
    </div>
  );
}