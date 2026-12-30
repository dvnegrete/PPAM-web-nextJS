import { WEEKDAY_TITLES } from '@/lib/calendar-labels';
import { rango12h } from '@/lib/horas';
import type { RecurringSlot } from '@/lib/types';

/**
 * La quinta semana solo existe en algunos meses y se cubre por inscripción, así
 * que un lugar sin titular ahí no es, por lo general, un turno fijo que ofrecer.
 */
export const FIFTH_WEEK = 5;

const ORDINAL_TITLES = ['', 'Primer', 'Segundo', 'Tercer', 'Cuarto', 'Quinto'];

/** Qué días entran en el reporte; se combinan libremente. */
export interface SlotFilter {
  weekdays: boolean;
  weekends: boolean;
  /** Suma la quinta semana a los días elegidos. */
  fifthWeek: boolean;
}

function isWeekend(slot: RecurringSlot): boolean {
  return slot.weekday === 0 || slot.weekday === 6;
}

export function filterSlots(slots: RecurringSlot[], filter: SlotFilter): RecurringSlot[] {
  return slots.filter(
    (slot) =>
      (isWeekend(slot) ? filter.weekends : filter.weekdays) &&
      (filter.fifthWeek || slot.weekOfMonth !== FIFTH_WEEK),
  );
}

/** Un día con lugares libres: «Lunes» o «Primer sábado del mes». */
export interface AvailableDay {
  key: string;
  title: string;
  isWeekend: boolean;
  slots: Array<{ templateId: string; range: string; freeSlots: number }>;
}

/**
 * Las franjas con lugares sin titular, agrupadas por día.
 *
 * Primero las de todas las semanas, de lunes a domingo; después las que dependen
 * de la semana del mes, en el mismo orden que el rol del mes.
 */
export function groupAvailableSlots(slots: RecurringSlot[]): AvailableDay[] {
  const available = slots
    .filter((slot) => slot.freeSlots > 0)
    .sort(
      (a, b) =>
        a.weekOfMonth - b.weekOfMonth ||
        ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7) ||
        a.startMinute - b.startMinute,
    );

  const days = new Map<string, AvailableDay>();
  for (const slot of available) {
    const key = `${slot.weekOfMonth}:${slot.weekday}`;
    const weekday = WEEKDAY_TITLES[slot.weekday];
    const day = days.get(key) ?? {
      key,
      title:
        slot.weekOfMonth === 0
          ? `${weekday} (cada semana)`
          : `${ORDINAL_TITLES[slot.weekOfMonth]} ${weekday.toLowerCase()} del mes`,
      isWeekend: isWeekend(slot),
      slots: [],
    };
    day.slots.push({
      templateId: slot.templateId,
      range: rango12h(slot.startMinute, slot.endMinute),
      freeSlots: slot.freeSlots,
    });
    days.set(key, day);
  }
  return [...days.values()];
}

/** «1 lugar» o «3 lugares». */
export function placesLabel(count: number): string {
  return count === 1 ? '1 lugar' : `${count} lugares`;
}

/** El mensaje para el chat, con las negritas de WhatsApp. No lleva nombres. */
export function availableSlotsMessage(days: AvailableDay[], location: string): string {
  const blocks = days.map((day) =>
    [
      `*${day.title}*`,
      ...day.slots.map((slot) => `• ${slot.range}: ${placesLabel(slot.freeSlots)}`),
    ].join('\n'),
  );
  return [`*Turnos fijos disponibles*\n${location}`, ...blocks].join('\n\n');
}
