'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchMonthRoster } from '@/lib/services/calendar';
import type { DiaDelRol, PersonaDelRol, RolMensual } from '@/lib/types';
import { MONTH_NAMES } from '@/lib/calendar-labels';
import { errorMessage } from '@/lib/errors';
import { Lienzo, PieDeImagen } from './lienzo';

/**
 * Rol del mes para el grupo de WhatsApp.
 *
 * Son dos imágenes porque los dos lados del mes se leen distinto: entre semana
 * la gente es la misma cada semana y basta una tabla, mientras que el fin de
 * semana cambia de gente cada fecha. Quien ya avisó que no va no aparece.
 */
export function RolDelMes({ locationId }: { locationId: string }) {
  const hoy = new Date();
  const [year, setYear] = useState(hoy.getFullYear());
  const [month, setMonth] = useState(hoy.getMonth() + 1);
  const [rol, setRol] = useState<RolMensual | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      setRol(await fetchMonthRoster(locationId, year, month));
    } catch (problem) {
      setError(errorMessage(problem, 'No se pudo cargar el rol del mes'));
    } finally {
      setCargando(false);
    }
  }, [locationId, year, month]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const sufijo = `${year}-${String(month).padStart(2, '0')}`;
  const vacio = rol !== null && rol.weekdays.length === 0 && rol.weekends.length === 0;

  return (
    <section>
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'end', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <label style={{ marginBottom: 0, width: 130 }}>
          <span>Mes</span>
          <select value={month} onChange={(event) => setMonth(Number(event.target.value))}>
            {MONTH_NAMES.map((nombre, indice) => (
              <option key={nombre} value={indice + 1}>{nombre}</option>
            ))}
          </select>
        </label>
        <label style={{ marginBottom: 0, width: 100 }}>
          <span>Año</span>
          <input
            type="number"
            value={year}
            onChange={(event) => setYear(Number(event.target.value))}
            min={2020}
            max={2100}
          />
        </label>
        <button onClick={() => void cargar()} disabled={cargando}>
          {cargando ? 'Cargando…' : 'Actualizar'}
        </button>
      </div>

      {error && <p className="aviso">{error}</p>}
      {vacio && (
        <p className="tenue">
          Este mes todavía no tiene turnos. Genéralo primero desde la pestaña Calendario.
        </p>
      )}

      {rol && !vacio && (
        <>
          <Lienzo
            titulo="Entre semana"
            tituloAlCompartir="Rol del mes · Entre semana"
            archivo={`rol-entre-semana-${sufijo}.png`}
            abiertoAlInicio={false}
          >
            <ImagenEntreSemana rol={rol} />
          </Lienzo>
          <Lienzo
            titulo="Fines de semana"
            tituloAlCompartir="Rol del mes · Fines de semana"
            archivo={`rol-fin-de-semana-${sufijo}.png`}
            variante="fin-de-semana"
          >
            <ImagenFinDeSemana rol={rol} />
          </Lienzo>
        </>
      )}
    </section>
  );
}

function Encabezado({ rol, subtitulo }: { rol: RolMensual; subtitulo: string }) {
  return (
    <header className="rol-encabezado">
      <div>
        <div className="rol-punto">{rol.locationName}</div>
        <div className="rol-titulo">Rol de {rol.monthLabel}</div>
      </div>
      <div className="rol-subtitulo">{subtitulo}</div>
    </header>
  );
}

function Persona({ persona }: { persona: PersonaDelRol }) {
  return (
    <div className="rol-persona">
      <div className="rol-nombre">
        {persona.name}
        {persona.isCaptain && <span className="rol-capitan">(C)</span>}
      </div>
      <div className="rol-telefono">{persona.phone}</div>
    </div>
  );
}

/**
 * Columnas de personas por turno: tres, que es el cupo de siempre, salvo que en
 * esta imagen algún turno lleve más gente.
 */
function columnasPara(dias: DiaDelRol[]): number {
  return Math.max(3, ...dias.flatMap((dia) => dia.slots.map((turno) => turno.people.length)));
}

/** Un día con una fila por turno y una columna por persona. */
function BloqueDia({
  dia,
  columnas,
  verde = false,
  markAvailable = false,
}: {
  dia: DiaDelRol;
  columnas: number;
  verde?: boolean;
  /** Añade el asterisco que remite a la nota bajo el encabezado. */
  markAvailable?: boolean;
}) {
  return (
    <table className={`rol-tabla ${verde ? 'semana-verde' : ''}`}>
      {/* Con `table-layout: fixed` los anchos salen de aquí, no del encabezado. */}
      <colgroup>
        <col className="rol-col-hora" />
        {Array.from({ length: columnas }, (_, indice) => (
          <col key={indice} />
        ))}
      </colgroup>
      <thead>
        <tr>
          <th colSpan={columnas + 1}>
            {dia.title}
            {dia.subtitle && <span className="rol-fecha"> · {dia.subtitle}</span>}
          </th>
        </tr>
      </thead>
      <tbody>
        {dia.slots.map((turno) => (
          <tr key={turno.startMinute}>
            <td className="rol-hora">{turno.range}</td>
            {Array.from({ length: columnas }, (_, indice) => {
              const persona = turno.people[indice];
              const libre = indice - turno.people.length < turno.missing;
              return (
                <td key={indice}>
                  {persona ? (
                    <Persona persona={persona} />
                  ) : (
                    libre && (
                      <div className="rol-falta">Lugar disponible{markAvailable && '*'}</div>
                    )
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ImagenEntreSemana({ rol }: { rol: RolMensual }) {
  const columnas = columnasPara(rol.weekdays);
  return (
    <>
      <Encabezado rol={rol} subtitulo="Lunes a viernes · se repite todas las semanas" />
      {rol.weekdays.map((dia) => (
        <BloqueDia key={dia.title} dia={dia} columnas={columnas} />
      ))}
      <PieDeImagen />
    </>
  );
}

/**
 * Alterna azul y verde por semana del mes, empezando en azul: «Primer sábado» y
 * «Primer domingo» van en azul, los segundos en verde, y así. La semana sale del
 * ordinal del título, que es como el servidor ya los agrupa y ordena.
 */
function semanasEnVerde(dias: DiaDelRol[]): boolean[] {
  const ordinales: string[] = [];
  return dias.map((dia) => {
    const ordinal = dia.title.split(' ')[0];
    if (!ordinales.includes(ordinal)) ordinales.push(ordinal);
    return ordinales.indexOf(ordinal) % 2 === 1;
  });
}

/**
 * En fin de semana un lugar puede salir libre solo en una fecha, porque su
 * titular avisó que no va. La nota evita que se lea como un turno sin titular.
 */
const AVAILABLE_SPOT_NOTE =
  '* Lugar disponible generalmente por una cancelación que un participante ha registrado anteriormente. ' +
  'No disponible de forma permanente.';

function ImagenFinDeSemana({ rol }: { rol: RolMensual }) {
  const columnas = columnasPara(rol.weekends);
  const verdes = semanasEnVerde(rol.weekends);
  // La nota solo acompaña a la imagen si de verdad hay algún lugar marcado.
  const hasAvailableSpots = rol.weekends.some((dia) => dia.slots.some((turno) => turno.missing > 0));
  return (
    <>
      <Encabezado rol={rol} subtitulo="Sábados y domingos" />
      {hasAvailableSpots && <p className="rol-note">{AVAILABLE_SPOT_NOTE}</p>}
      {rol.weekends.map((dia, indice) => (
        <BloqueDia key={dia.title} dia={dia} columnas={columnas}
          verde={verdes[indice]}
          markAvailable
        />
      ))}
      <PieDeImagen />
    </>
  );
}
