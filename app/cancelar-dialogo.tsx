'use client';

import { useState } from 'react';
import { errorMessage } from '@/lib/errors';

interface Props {
  nombre: string;
  turno: string;
  motivos: Array<{ code: string; label: string }>;
  /** Nombre de su cónyuge si también atiende **este** turno; `null` si no. */
  conyuge: string | null;
  /**
   * El turno ya empezó: la baja se registra solo para el histórico, sin liberar
   * el lugar ni convocar a nadie. Es el caso de quien faltó y del que el motivo
   * se supo después.
   */
  pasado?: boolean;
  onCancelar: (reasonCode: string, reason: string, tambienConyuge: boolean) => Promise<void>;
  onCerrar: () => void;
}

/**
 * Confirmación de una baja.
 *
 * Pide el motivo porque después sirve para entender los reportes, pero no obliga
 * a escribir nada: en el momento en que se captura, lo urgente es que el turno
 * quede liberado cuanto antes.
 */
export function CancelarDialogo({
  nombre,
  turno,
  motivos,
  conyuge,
  pasado = false,
  onCancelar,
  onCerrar,
}: Props) {
  const [codigo, setCodigo] = useState(motivos[0]?.code ?? 'otro');
  const [detalle, setDetalle] = useState('');
  // Apagada a propósito: cancelar libera un lugar y convoca al grupo, así que
  // que un clic de más dé de baja a dos personas es demasiado fácil. Marcarla
  // tiene que ser un gesto deliberado.
  const [tambienConyuge, setTambienConyuge] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function confirmar() {
    setOcupado(true);
    setError(null);
    try {
      await onCancelar(codigo, detalle.trim(), tambienConyuge);
    } catch (problema) {
      setError(errorMessage(problema, 'No se pudo cancelar'));
      setOcupado(false);
    }
  }

  return (
    <div className="telon" role="dialog" aria-modal="true" aria-label="Cancelar a un participante">
      {/* Verde y con el nombre al frente: se distingue a simple vista del
          diálogo rojo que cancela el turno completo. */}
      <div className="dialogo alcance-persona">
        <span className="alcance">{tambienConyuge ? 'Esta persona y su cónyuge' : 'Solo esta persona'}</span>
        <h3>{pasado ? 'Registrar la baja de un participante' : 'Cancelar a un participante'}</h3>
        <p className="persona-afectada">{nombre}</p>
        <p className="tenue">{turno}</p>

        {pasado && (
          <div className="aviso atencion">
            Este turno ya pasó. La baja se registra solo para el histórico: no libera el lugar ni
            aparece en la encuesta ni en las confirmaciones.
          </div>
        )}

        {error && <div className="aviso error">{error}</div>}

        <label>
          <span>Motivo</span>
          <select value={codigo} onChange={(evento) => setCodigo(evento.target.value)}>
            {motivos.map((motivo) => (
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
            onChange={(evento) => setDetalle(evento.target.value)}
            placeholder="Avisó por mensaje"
          />
        </label>

        {conyuge && (
          <label className="casilla">
            <input
              type="checkbox"
              checked={tambienConyuge}
              onChange={(evento) => setTambienConyuge(evento.target.checked)}
            />
            <span>
              También cancelar a <strong>{conyuge}</strong>, su cónyuge, que atiende este mismo
              turno. Se registra con el mismo motivo.
            </span>
          </label>
        )}

        {!pasado && (
          <p className="tenue">
            {tambienConyuge
              ? 'Los dos lugares quedan libres de inmediato y aparecerán en la encuesta del grupo.'
              : 'El lugar queda libre de inmediato y aparecerá en la encuesta del grupo.'}
          </p>
        )}

        <div className="dialogo-acciones">
          <button onClick={onCerrar} disabled={ocupado}>
            Volver
          </button>
          <button className="primario" onClick={() => void confirmar()} disabled={ocupado}>
            {ocupado
              ? pasado
                ? 'Registrando…'
                : 'Cancelando…'
              : pasado
                ? tambienConyuge
                  ? 'Registrar a los dos en el histórico'
                  : 'Registrar en el histórico'
                : tambienConyuge
                  ? 'Cancelar a los dos'
                  : 'Confirmar cancelación'}
          </button>
        </div>
      </div>
    </div>
  );
}
