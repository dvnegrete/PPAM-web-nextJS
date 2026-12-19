'use client';

import { useCallback, useEffect, useState } from 'react';
import { MONTH_NAMES } from '@/lib/calendar-labels';
import { errorMessage } from '@/lib/errors';
import { fetchAbsenceReport, type YearMonth } from '@/lib/services/reports';
import type { AbsenceCell, AbsenceMonth, AbsenceReport, Location } from '@/lib/types';

/** Meses que admite un reporte; el servidor aplica el mismo límite. */
const MAX_MESES = 12;

/** Lunes a domingo, como las columnas que arma el servidor. */
const DIAS = [
  { nombre: 'Lunes', inicial: 'L' },
  { nombre: 'Martes', inicial: 'M' },
  { nombre: 'Miércoles', inicial: 'M' },
  { nombre: 'Jueves', inicial: 'J' },
  { nombre: 'Viernes', inicial: 'V' },
  { nombre: 'Sábado', inicial: 'S' },
  { nombre: 'Domingo', inicial: 'D' },
];

function mesesEntre(desde: YearMonth, hasta: YearMonth): number {
  return (hasta.year - desde.year) * 12 + (hasta.month - desde.month) + 1;
}

/** «8 dic», a partir de AAAA-MM-DD. */
function diaCorto(fecha: string): string {
  const [, mes, dia] = fecha.split('-');
  return `${Number(dia)} ${MONTH_NAMES[Number(mes) - 1]?.slice(0, 3).toLowerCase() ?? ''}`;
}

type DecisionCancellation = AbsenceMonth['decisionCancellations'][number];

/** Los turnos cancelados, juntos por día y en el orden en que llegan. */
function agruparPorDia(turnos: DecisionCancellation[]) {
  const dias = new Map<string, DecisionCancellation[]>();
  for (const turno of turnos) dias.set(turno.date, [...(dias.get(turno.date) ?? []), turno]);
  return [...dias].map(([date, delDia]) => ({ date, turnos: delDia }));
}

/** «Sábado 12 dic», a partir de AAAA-MM-DD. */
function diaLargo(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const indice = (new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay() + 6) % 7;
  return `${DIAS[indice].nombre} ${diaCorto(fecha)}`;
}

/** «Pto. 3 Chipitlan, Secundaria #4», o solo el nombre si no hay dirección; como en la encuesta. */
function ubicacion(location: Location): string {
  const direccion = location.address?.trim();
  return direccion ? `${location.name}, ${direccion}` : location.name;
}

function SelectorMes({
  etiqueta,
  valor,
  onCambiar,
}: {
  etiqueta: string;
  valor: YearMonth;
  onCambiar: (valor: YearMonth) => void;
}) {
  return (
    <fieldset className="selector-mes">
      <legend>{etiqueta}</legend>
      <select
        aria-label={`Mes ${etiqueta.toLowerCase()}`}
        value={valor.month}
        onChange={(e) => onCambiar({ ...valor, month: Number(e.target.value) })}
      >
        {MONTH_NAMES.map((nombre, indice) => (
          <option key={nombre} value={indice + 1}>
            {nombre}
          </option>
        ))}
      </select>
      <input
        aria-label={`Año ${etiqueta.toLowerCase()}`}
        type="number"
        value={valor.year}
        onChange={(e) => onCambiar({ ...valor, year: Number(e.target.value) })}
      />
    </fieldset>
  );
}

/**
 * Ausencias por turno: por cada mes, una tabla de semanas por días de la semana
 * con el número de ausencias de cada día.
 */
export function ReporteAusencias({
  locationId,
  location,
}: {
  locationId: string;
  location: Location;
}) {
  const hoy = new Date();
  const actual = { year: hoy.getFullYear(), month: hoy.getMonth() + 1 };
  const [desde, setDesde] = useState<YearMonth>(actual);
  const [hasta, setHasta] = useState<YearMonth>(actual);
  const [reporte, setReporte] = useState<AbsenceReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const meses = mesesEntre(desde, hasta);
  const rangoInvalido =
    meses < 1
      ? 'El mes final no puede ser anterior al inicial.'
      : meses > MAX_MESES
        ? `Un reporte abarca como máximo ${MAX_MESES} meses; elegiste ${meses}.`
        : null;

  const cargar = useCallback(async () => {
    if (rangoInvalido) return;
    setCargando(true);
    setError(null);
    try {
      setReporte(await fetchAbsenceReport(locationId, desde, hasta));
    } catch (problema) {
      setError(errorMessage(problema, 'No se pudo generar el reporte'));
    } finally {
      setCargando(false);
    }
  }, [locationId, desde, hasta, rangoInvalido]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  return (
    <div className="reporte-ausencias">
      {/* Solo en el PDF: va antes del primer mes, así que queda en la primera hoja. */}
      <header className="titulo-impresion solo-imprimir">
        <h2>Ausencias PPAM</h2>
        <p>{ubicacion(location)}</p>
      </header>

      <div className="tarjeta seccion-color azul month-controls no-imprimir">
        <SelectorMes etiqueta="Desde" valor={desde} onCambiar={setDesde} />
        <SelectorMes etiqueta="Hasta" valor={hasta} onCambiar={setHasta} />
        <button
          onClick={() => window.print()}
          disabled={!reporte || cargando || Boolean(rangoInvalido)}
        >
          Imprimir
        </button>
      </div>

      <p className="tenue reporte-nota">
        Cuenta las cancelaciones de participantes y los lugares no cubiertos de los turnos
        cancelados porque no llegaron o no se completó el mínimo.
      </p>

      {rangoInvalido && <div className="aviso atencion">{rangoInvalido}</div>}
      {error && <div className="aviso error">{error}</div>}
      {cargando && <p className="tenue">Generando…</p>}

      {!rangoInvalido &&
        !cargando &&
        reporte?.months.map((mes) => <TablaMes key={`${mes.year}-${mes.month}`} mes={mes} />)}
    </div>
  );
}

function Celda({ celda }: { celda: AbsenceCell }) {
  if (!celda.date) return <td className="fuera" aria-label="Fuera del mes" />;
  if (!celda.hasShifts) {
    return (
      <td className="sin-turnos" title={`${diaCorto(celda.date)}: sin turnos`}>
        —
      </td>
    );
  }
  return (
    <td
      className={celda.absences > 0 ? 'con-ausencias' : 'cero'}
      title={`${diaCorto(celda.date)}: ${celda.absences} ausencia(s)`}
    >
      {celda.absences}
    </td>
  );
}

function TablaMes({ mes }: { mes: AbsenceMonth }) {
  return (
    <div className="tarjeta reporte-mes">
      <h3>
        {mes.label}
      </h3>

      <div className="tabla-desplazable">
        <table className="tabla-ausencias">
          <thead>
            <tr>
              <th scope="col">Semana</th>
              {DIAS.map((dia) => (
                <th key={dia.nombre} scope="col" className="numero">
                  <span className="dia-completo">{dia.nombre}</span>
                  <abbr className="dia-inicial" title={dia.nombre}>
                    {dia.inicial}
                  </abbr>
                </th>
              ))}
              <th scope="col" className="numero total">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {mes.weeks.map((semana) => (
              <tr key={semana.week}>
                <th scope="row">{semana.label}</th>
                {semana.days.map((celda, indice) => (
                  <Celda key={indice} celda={celda} />
                ))}
                <td className="numero total">{semana.total}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              {mes.weekdayTotals.map((total, indice) => (
                <td key={indice} className="numero total">
                  {total}
                </td>
              ))}
              <td className="numero total gran-total">{mes.total}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {mes.decisionCancellations.length > 0 && (
        <div className="cancelados-decision">
          <h4>Turnos cancelados por decisión de los encargados (no cuentan como ausencias)</h4>
          <ul>
            {agruparPorDia(mes.decisionCancellations).map(({ date, turnos }) => (
              <li key={date}>
                <strong>{diaLargo(date)}</strong>
                <span className="tenue">
                  {' '}
                  · {turnos.length === 1 ? '1 turno' : `${turnos.length} turnos`} ·{' '}
                  {[...new Set(turnos.map((turno) => turno.reason))].join('; ')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
