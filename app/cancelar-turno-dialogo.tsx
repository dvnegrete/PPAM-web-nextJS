'use client';

import { useState } from 'react';
import { errorMessage } from '@/lib/errors';
import { rangoTurno } from '@/lib/horas';
import type { DashboardShift } from '@/lib/types';
import { SHIFT_CANCEL_REASONS } from '@/lib/types';

/** Si el turno ya empezó: cancelarlo solo deja constancia de que no se hizo. */
export function turnoYaEmpezo(turno: DashboardShift): boolean {
  return new Date(turno.startsAt).getTime() <= Date.now();
}

interface CancelarProps {
  /** «Sábado 19 de diciembre», para el encabezado. */
  etiquetaDia: string;
  /** Uno, o todos los del día que no estén cancelados. */
  turnos: DashboardShift[];
  onCancelar: (reasonCode: string, reason: string) => Promise<void>;
  onCerrar: () => void;
}

/**
 * Confirmación para cancelar un turno completo o el día entero.
 *
 * El botón de confirmar dice cuántos turnos van a cancelarse: es lo que evita
 * que «Cancelar todo el día» se pulse pensando en un solo turno.
 */
export function CancelarTurnoDialogo({ etiquetaDia, turnos, onCancelar, onCerrar }: CancelarProps) {
  const [codigo, setCodigo] = useState(SHIFT_CANCEL_REASONS[0].code);
  const [detalle, setDetalle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const pasados = turnos.filter(turnoYaEmpezo).length;
  const asignados = turnos.reduce((total, turno) => total + turno.participants.length, 0);
  const varios = turnos.length > 1;

  async function confirmar() {
    setOcupado(true);
    setError(null);
    try {
      await onCancelar(codigo, detalle.trim());
    } catch (problema) {
      setError(errorMessage(problema, 'No se pudo cancelar'));
      setOcupado(false);
    }
  }

  return (
    <div className="telon" role="dialog" aria-modal="true" aria-label="Cancelar turno completo">
      {/* Rojo y con la etiqueta de alcance al frente: se distingue a simple
          vista del diálogo verde que cancela a una sola persona. */}
      <div className="dialogo alcance-turno">
        <span className="alcance">
          {varios ? `Día completo · ${turnos.length} turnos` : 'Turno completo'}
        </span>
        <h3>{varios ? 'Cancelar todo el día' : 'Cancelar el turno completo'}</h3>
        <p className="tenue">
          {etiquetaDia}
          {asignados > 0 &&
            ` · afecta a ${asignados} ${asignados === 1 ? 'persona asignada' : 'personas asignadas'}`}
        </p>

        <ul className="lista-turnos-afectados">
          {turnos.map((turno) => (
            <li key={turno.id}>
              <strong>{rangoTurno(turno)}</strong>
              <span className="tenue">
                {' '}
                ·{' '}
                {turno.participants.length === 0
                  ? 'sin nadie asignado'
                  : turno.participants.map((persona) => persona.name).join(', ')}
              </span>
            </li>
          ))}
        </ul>

        {pasados > 0 && (
          <div className="aviso atencion">
            {pasados === turnos.length
              ? varios
                ? 'Estos turnos ya pasaron: '
                : 'Este turno ya pasó: '
              : `${pasados} de estos turnos ya pasaron: `}
            la cancelación se registra solo para el histórico.
          </div>
        )}

        {error && <div className="aviso error">{error}</div>}

        <label>
          <span>Motivo</span>
          <select value={codigo} onChange={(evento) => setCodigo(evento.target.value)}>
            {SHIFT_CANCEL_REASONS.map((motivo) => (
              <option key={motivo.code} value={motivo.code}>
                {motivo.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Detalle (opcional)</span>
          <input
            value={detalle}
            maxLength={200}
            onChange={(evento) => setDetalle(evento.target.value)}
            placeholder="Lluvia"
          />
        </label>

        <p className="tenue">
          {asignados > 0
            ? 'Quienes estaban asignados no cuentan como cancelación personal y no se les envía mensaje: avísalo en el grupo. '
            : ''}
          Se puede reactivar después si fue un error.
        </p>

        <div className="dialogo-acciones">
          <button onClick={onCerrar} disabled={ocupado}>
            Volver
          </button>
          <button className="primario-peligro" onClick={() => void confirmar()} disabled={ocupado}>
            {ocupado
              ? 'Cancelando…'
              : varios
                ? `Cancelar ${turnos.length} turnos`
                : 'Cancelar el turno'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ReactivarProps {
  etiquetaDia: string;
  turno: DashboardShift;
  onReactivar: () => Promise<void>;
  onCerrar: () => void;
}

/** Confirmación corta para deshacer la cancelación de un turno. */
export function ReactivarTurnoDialogo({
  etiquetaDia,
  turno,
  onReactivar,
  onCerrar,
}: ReactivarProps) {
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function confirmar() {
    setOcupado(true);
    setError(null);
    try {
      await onReactivar();
    } catch (problema) {
      setError(errorMessage(problema, 'No se pudo reactivar'));
      setOcupado(false);
    }
  }

  return (
    <div className="telon" role="dialog" aria-modal="true" aria-label="Reactivar turno">
      <div className="dialogo">
        <h3>Reactivar turno</h3>
        <p className="tenue">
          {etiquetaDia}, {rangoTurno(turno)}
        </p>
        {turno.cancelledReason && <p>Se canceló por: {turno.cancelledReason}.</p>}

        {error && <div className="aviso error">{error}</div>}

        <p className="tenue">
          {turno.participants.length > 0
            ? `Vuelve con quienes estaban asignados (${turno.participants.length}). `
            : ''}
          Quedará en el historial de movimientos.
        </p>

        <div className="dialogo-acciones">
          <button onClick={onCerrar} disabled={ocupado}>
            Volver
          </button>
          <button className="primario" onClick={() => void confirmar()} disabled={ocupado}>
            {ocupado ? 'Reactivando…' : 'Reactivar turno'}
          </button>
        </div>
      </div>
    </div>
  );
}
