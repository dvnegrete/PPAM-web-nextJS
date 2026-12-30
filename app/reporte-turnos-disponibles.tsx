'use client';

import { useEffect, useState } from 'react';
import {
  availableSlotsMessage,
  FIFTH_WEEK,
  filterSlots,
  groupAvailableSlots,
  placesLabel,
  type AvailableDay,
  type SlotFilter,
} from '@/lib/available-fixed-slots';
import { errorMessage } from '@/lib/errors';
import { fetchRecurringOverview } from '@/lib/services/recurring';
import { ubicacion } from '@/lib/texto';
import type { Location, RecurringSlot } from '@/lib/types';
import { BotonCopiar } from './boton-copiar';
import { Lienzo, PieDeImagen } from './lienzo';

/** Lugares sin titular en los turnos fijos, como imagen lista para un chat. */
export function ReporteTurnosDisponibles({
  locationId,
  location,
}: {
  locationId: string;
  location: Location;
}) {
  const [slots, setSlots] = useState<RecurringSlot[] | null>(null);
  const [filter, setFilter] = useState<SlotFilter>({
    weekdays: true,
    weekends: true,
    fifthWeek: false,
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Si se cambia de punto antes de que responda, esa respuesta ya no aplica.
    let current = true;
    setSlots(null);
    setError(null);
    fetchRecurringOverview(locationId)
      .then((overview) => {
        if (current) setSlots(overview.slots);
      })
      .catch((problem) => {
        if (current) setError(errorMessage(problem, 'No se pudo generar el reporte'));
      });
    return () => {
      current = false;
    };
  }, [locationId]);

  if (error) return <div className="aviso error">{error}</div>;
  if (!slots) return <p className="tenue">Generando…</p>;
  if (slots.length === 0) {
    return (
      <div className="aviso atencion">
        Este punto no tiene franjas horarias configuradas todavía.
      </div>
    );
  }

  const hasFifthWeek = slots.some((slot) => slot.weekOfMonth === FIFTH_WEEK);
  const days = groupAvailableSlots(filterSlots(slots, filter));
  const noneSelected = !filter.weekdays && !filter.weekends;
  const message = availableSlotsMessage(days, ubicacion(location));

  function toggle(option: keyof SlotFilter) {
    setFilter((current) => ({ ...current, [option]: !current[option] }));
  }

  return (
    <>
      <fieldset className="tarjeta opciones-reporte">
        <legend>Qué incluir en la imagen</legend>
        <Option
          label="Entre semana"
          checked={filter.weekdays}
          onToggle={() => toggle('weekdays')}
        />
        <Option
          label="Fines de semana"
          checked={filter.weekends}
          onToggle={() => toggle('weekends')}
        />
        {hasFifthWeek && (
          <Option
            label="5.ª semana del mes"
            checked={filter.fifthWeek}
            onToggle={() => toggle('fifthWeek')}
          />
        )}
      </fieldset>

      {noneSelected ? (
        <div className="aviso atencion">Elige entre semana, fines de semana o ambos.</div>
      ) : days.length === 0 ? (
        <div className="aviso exito">No hay lugares disponibles en los días elegidos.</div>
      ) : (
        <>
          <Lienzo
            titulo="Imagen para compartir"
            tituloAlCompartir="Turnos fijos disponibles"
            archivo="turnos-fijos-disponibles.png"
          >
            <AvailableSlotsImage days={days} location={location} />
          </Lienzo>
          <div className="atajos">
            <BotonCopiar key={message} texto={message} etiqueta="Copiar como texto" />
          </div>
        </>
      )}
    </>
  );
}

function Option({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <label>
      <input type="checkbox" checked={checked} onChange={onToggle} />
      <span>{label}</span>
    </label>
  );
}

function AvailableSlotsImage({ days, location }: { days: AvailableDay[]; location: Location }) {
  const places = days
    .flatMap((day) => day.slots)
    .reduce((sum, slot) => sum + slot.freeSlots, 0);
  return (
    <>
      <header className="rol-encabezado">
        <div>
          <div className="rol-punto">{ubicacion(location)}</div>
          <div className="rol-titulo">Turnos fijos disponibles</div>
        </div>
        <div className="rol-subtitulo disponibles-total">{placesLabel(places)}</div>
      </header>
      <DaySection title="Entre semana" days={days.filter((day) => !day.isWeekend)} />
      <DaySection title="Fines de semana" days={days.filter((day) => day.isWeekend)} weekend />
      <PieDeImagen />
    </>
  );
}

function DaySection({
  title,
  days,
  weekend = false,
}: {
  title: string;
  days: AvailableDay[];
  weekend?: boolean;
}) {
  if (days.length === 0) return null;
  return (
    <section className={`disponibles-seccion ${weekend ? 'fin-de-semana' : ''}`}>
      <h3>{title}</h3>
      <div className="disponibles-dias">
        {days.map((day) => (
          <div key={day.key} className="disponibles-dia">
            <h4>{day.title}</h4>
            {day.slots.map((slot) => (
              <div key={slot.templateId} className="disponibles-turno">
                <span>{slot.range}</span>
                <strong>{placesLabel(slot.freeSlots)}</strong>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
