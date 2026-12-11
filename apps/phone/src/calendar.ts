import { localTime } from '@light-tuner/core';

const two = (n: number) => String(Math.floor(n)).padStart(2, '0');

/** A daily calendar reminder in the standard .ics format. Times have no zone, so they follow the phone when it travels. */
export function calendarFile(start: Date, zone: string, made: Date): string {
  const t = localTime(start, zone), total = Math.round(t.minutes);
  const local = `${t.year}${two(t.month)}${two(t.day)}T${two(total / 60)}${two(total % 60)}00`;
  const stamp = made.toISOString().replace(/[-:]|\.\d+/g, '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Light Tuner//EN', 'BEGIN:VEVENT',
    `UID:wind-down-${stamp}@light-tuner`, `DTSTAMP:${stamp}`, `DTSTART:${local}`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY', 'TRANSP:TRANSPARENT',
    'SUMMARY:Wind down', 'DESCRIPTION:Warmer\\, dimmer light from now until bed.',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:Wind down', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}
