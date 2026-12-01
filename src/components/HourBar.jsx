import { HOURS } from '../utils/constants';
import { getShiftRanges, SHIFT_THEME } from '../utils/format';

export default function HourBar({ sched, className = 'w-full', onLightBg = false }) {
  const ranges = getShiftRanges(sched);
  const theme = SHIFT_THEME[sched?.type] || SHIFT_THEME['mañana'];
  const barOn = onLightBg && sched?.type === 'completo' ? 'bg-[#d50000]' : theme.barOn;
  const barOff = onLightBg && sched?.type === 'completo' ? 'bg-red-100' : theme.barOff;

  return (
    <div className={`flex gap-px ${className}`}>
      {HOURS.map((_, i) => {
        const active = ranges.some(r => i >= r.start && i <= r.end);
        return (
          <div
            key={i}
            className={`h-1.5 flex-1 rounded-[2px] transition-colors ${active ? barOn : barOff}`}
          />
        );
      })}
    </div>
  );
}