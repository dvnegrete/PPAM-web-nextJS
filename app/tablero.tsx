'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  cancelAssignment,
  coverShift,
  fetchAvailableParticipants,
  type ShiftCover,
} from '@/lib/services/assignments';
import { fetchDashboard, fetchRecentMovements } from '@/lib/services/dashboard';
import { cancelShifts, reactivateShifts } from '@/lib/services/shifts';
import type {
  Dashboard,
  DashboardDay,
  DashboardShift,
  ExternalCover,
  Movement,
} from '@/lib/types';
import { CANCEL_REASONS } from '@/lib/types';
import { fechaCorta, rangoTurno } from '@/lib/horas';
import { AgregarParticipante } from './agregar-participante';
import { CalendarioMes } from './calendario-mes';
import { CancelarDialogo } from './cancelar-dialogo';
import { CancelarTurnoDialogo, ReactivarTurnoDialogo } from './cancelar-turno-dialogo';
import { TurnoDetalle } from './turno-detalle';
import { errorMessage } from '@/lib/errors';

type Vista = 'calendario' | 'lista';
type RangoLista = '7d' | '14d';

const ETIQUETA_RANGO: Record<RangoLista, string> = {
  '7d': 'Próximos 7 días',
  '14d': 'Próximos 14 días',
};

function rangoDeLista(rango: RangoLista): { from: Date; to: Date } {
  const desde = new Date();
  desde.setHours(0, 0, 0, 0);
  const hasta = new Date(desde);
  hasta.setDate(hasta.getDate() + (rango === '7d' ? 7 : 14));
  hasta.setHours(23, 59, 59, 0);
  return { from: desde, to: hasta };
}

function rangoDeMes(year: number, month: number): { from: Date; to: Date } {
  return {
    from: new Date(year, month, 1),
    to: new Date(year, month + 1, 0, 23, 59, 59),
  };
}

export function Tablero({ locationId }: { locationId: string }) {
  const hoy = new Date();
  const [vista, setVista] = useState<Vista>('calendario');
  const [mes, setMes] = useState({ year: hoy.getFullYear(), month: hoy.getMonth() });
  const [rangoLista, setRangoLista] = useState<RangoLista>('7d');
  const [diaAbierto, setDiaAbierto] = useState<string | null>(null);

  const [datos, setDatos] = useState<Dashboard | null>(null);
  const [movimientos, setMovimientos] = useState<Movement[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const [cancelando, setCancelando] = useState<{
    assignmentId: string;
    nombre: string;
    turno: string;
    /** Su cónyuge, si atiende este mismo turno. */
    conyuge: string | null;
    /** El turno ya empezó: la baja queda solo en el histórico. */
    pasado: boolean;
  } | null>(null);
  const [agregando, setAgregando] = useState<DashboardShift | null>(null);
  /** Turnos completos por cancelar: uno, o los de un día. */
  const [cancelandoTurnos, setCancelandoTurnos] = useState<{
    etiquetaDia: string;
    turnos: DashboardShift[];
  } | null>(null);
  const [reactivando, setReactivando] = useState<{
    etiquetaDia: string;
    turno: DashboardShift;
  } | null>(null);
  const [historialDe, setHistorialDe] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const { from, to } =
        vista === 'calendario' ? rangoDeMes(mes.year, mes.month) : rangoDeLista(rangoLista);

      const [tablero, actividad] = await Promise.all([
        fetchDashboard(locationId, from, to),
        fetchRecentMovements(locationId, 8),
      ]);
      setDatos(tablero);
      setMovimientos(actividad);
    } catch (problema) {
      setError(errorMessage(problema, 'No se pudo cargar el tablero'));
    } finally {
      setCargando(false);
    }
  }, [locationId, vista, mes, rangoLista]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  // Al abrir el mes en curso, se muestra el detalle de hoy sin tener que tocarlo.
  useEffect(() => {
    if (vista !== 'calendario' || diaAbierto) return;
    const ahora = new Date();
    if (ahora.getFullYear() === mes.year && ahora.getMonth() === mes.month) {
      setDiaAbierto(
        `${mes.year}-${String(mes.month + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`,
      );
    }
  }, [vista, mes, diaAbierto]);

  async function cancelar(reasonCode: string, reason: string, tambienConyuge: boolean) {
    if (!cancelando) return;
    const { spouseCancelled } = await cancelAssignment(cancelando.assignmentId, {
      reasonCode,
      reason: reason || undefined,
      cancelSpouse: tambienConyuge,
    });
    // Se confirma a quién alcanzó la baja: el segundo nombre no se ve en el
    // diálogo, y sin decirlo quedaría la duda de si entró.
    const quienes = spouseCancelled
      ? `${cancelando.nombre} y ${spouseCancelled}`
      : cancelando.nombre;
    setAviso(
      cancelando.pasado
        ? `Quedó registrada en el histórico la baja de ${quienes}.`
        : spouseCancelled
          ? `Se cancelaron los turnos de ${quienes}.`
          : `Se canceló el turno de ${quienes}.`,
    );
    setCancelando(null);
    await cargar();
  }

  async function cancelarTurnos(reasonCode: string, reason: string) {
    if (!cancelandoTurnos) return;
    const { turnos, etiquetaDia } = cancelandoTurnos;
    const { cancelled } = await cancelShifts(
      locationId,
      turnos.map((turno) => turno.id),
      { reasonCode, reason: reason || undefined },
    );
    const dia = etiquetaDia.toLowerCase();
    setAviso(
      turnos.length === 1
        ? `Se canceló el turno de ${rangoTurno(turnos[0])} del ${dia}.`
        : `Se cancelaron ${cancelled} turnos del ${dia}.`,
    );
    setCancelandoTurnos(null);
    await cargar();
  }

  async function reactivar() {
    if (!reactivando) return;
    const { cancelledAssignments } = await reactivateShifts(locationId, [reactivando.turno.id]);
    setAviso(
      `Se reactivó el turno de ${rangoTurno(reactivando.turno)}.` +
        (cancelledAssignments > 0
          ? ` ${cancelledAssignments === 1 ? 'Una baja sigue registrada' : `${cancelledAssignments} bajas siguen registradas`}: si alguien sí va a asistir, agrégalo de nuevo.`
          : ''),
    );
    setReactivando(null);
    await cargar();
  }

  /** Los turnos del día que todavía se pueden cancelar. */
  function vigentes(dia: DashboardDay): DashboardShift[] {
    return dia.shifts.filter((turno) => turno.status !== 'CANCELLED');
  }

  /**
   * Los candidatos del turno abierto.
   *
   * Va en `useCallback` porque es dependencia del efecto que los carga en el
   * diálogo: como lambda suelta se recreaba en cada repintado del Tablero y
   * volvía a pedir el padrón entero cada vez.
   */
  const cargarCandidatos = useCallback(async () => {
    if (!agregando) return [];
    return fetchAvailableParticipants(locationId, agregando.id);
  }, [locationId, agregando]);

  async function agregar(participantId: string) {
    if (!agregando) return;
    await registrarCobertura({ participantId });
  }

  /**
   * Registra a quien cubre sin estar en el padrón de este punto.
   *
   * El servidor resuelve si hay que crear su registro mínimo o reutilizar el que
   * ya tenga, por su teléfono; aquí solo se mandan los datos capturados.
   */
  async function agregarExterno(datos: ExternalCover) {
    if (!agregando) return;
    await registrarCobertura({
      external: {
        firstName: datos.firstName.trim(),
        paternalSurname: datos.paternalSurname.trim(),
        phone: datos.phone.trim(),
        note: datos.note.trim() || undefined,
      },
    });
  }

  async function registrarCobertura(cover: ShiftCover) {
    if (!agregando) return;
    await coverShift(locationId, agregando.id, cover);
    setAgregando(null);
    await cargar();
  }

  /**
   * Abre la cancelación sabiendo si su cónyuge atiende **este mismo** turno.
   *
   * No hace falta consultar nada: si los dos están en el turno, los dos vienen
   * en `turno.participants`, y cada uno trae su `spouseId`.
   */
  function abrirCancelacion(turno: DashboardShift, turnoTexto: string) {
    return (assignmentId: string, nombre: string) => {
      const persona = turno.participants.find((p) => p.assignmentId === assignmentId);
      const conyuge = persona?.spouseId
        ? (turno.participants.find((p) => p.participantId === persona.spouseId)?.name ?? null)
        : null;
      setCancelando({
        assignmentId,
        nombre,
        turno: turnoTexto,
        conyuge,
        pasado: new Date(turno.startsAt).getTime() <= Date.now(),
      });
    };
  }

  const resumen = datos?.summary;
  const diaDetalle = datos?.days.find((dia) => dia.date === diaAbierto) ?? null;

  return (
    <section>
      {error && <div className="aviso error">{error}</div>}
      {aviso && <div className="aviso exito">{aviso}</div>}

      <div className="tablero-barra">
        <div className="segmentado" role="group" aria-label="Vista">
          <button
            onClick={() => setVista('calendario')}
            className={vista === 'calendario' ? 'primario' : ''}
            aria-pressed={vista === 'calendario'}
          >
            Calendario
          </button>
          <button
            onClick={() => setVista('lista')}
            className={vista === 'lista' ? 'primario' : ''}
            aria-pressed={vista === 'lista'}
          >
            Lista
          </button>
        </div>

        {vista === 'lista' && (
          <div className="segmentado" role="group" aria-label="Periodo">
            {(['7d', '14d'] as RangoLista[]).map((opcion) => (
              <button
                key={opcion}
                onClick={() => setRangoLista(opcion)}
                className={rangoLista === opcion ? 'primario' : ''}
                aria-pressed={rangoLista === opcion}
              >
                {ETIQUETA_RANGO[opcion]}
              </button>
            ))}
          </div>
        )}

        <button onClick={() => void cargar()} disabled={cargando}>
          Actualizar
        </button>
      </div>

      {!cargando && vista === 'calendario' && datos && (
        <div className="calendario-con-detalle">
          <CalendarioMes
            year={mes.year}
            month={mes.month}
            days={datos.days}
            seleccionado={diaAbierto}
            onSeleccionar={(fecha) => {
              setDiaAbierto(fecha === diaAbierto ? null : fecha);
              setHistorialDe(null);
            }}
            onCambiarMes={(year, month) => {
              setMes({ year, month });
              setDiaAbierto(null);
            }}
          />

          <div className="detalle-dia">
            {diaDetalle ? (
              <div className="tarjeta dia seccion-color verde">
                <CabeceraDia
                  dia={diaDetalle}
                  vigentes={vigentes(diaDetalle)}
                  onCancelarDia={(turnos) =>
                    setCancelandoTurnos({ etiquetaDia: diaDetalle.label, turnos })
                  }
                />
                {diaDetalle.shifts.map((turno) => (
                  <TurnoDetalle
                    key={turno.id}
                    turno={turno}
                    etiquetaDia={diaDetalle.label}
                    historialAbierto={historialDe === turno.id}
                    onAlternarHistorial={() =>
                      setHistorialDe(historialDe === turno.id ? null : turno.id)
                    }
                    onCancelar={abrirCancelacion(
                      turno,
                      `${diaDetalle.label}, ${rangoTurno(turno)}`,
                    )}
                    onAgregar={() => setAgregando(turno)}
                    onCancelarTurno={() =>
                      setCancelandoTurnos({ etiquetaDia: diaDetalle.label, turnos: [turno] })
                    }
                    onReactivar={() => setReactivando({ etiquetaDia: diaDetalle.label, turno })}
                  />
                ))}
              </div>
            ) : (
              <div className="tarjeta vacio seccion-color verde">
                <p className="tenue">
                  Toca un día del calendario para ver sus turnos y a quién le toca.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {movimientos.length > 0 && (
        <details className="tarjeta actividad seccion-color morado">
          <summary>
            Actividad reciente · lo último fue {movimientos[0].description.toLowerCase()}
          </summary>
          <ul className="lista-movimientos">
            {movimientos.map((movimiento) => (
              <li key={movimiento.id}>
                <span>{movimiento.description}</span>
                <span className="tenue">
                  {fechaCorta(movimiento.at)} · registró {movimiento.by}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {resumen && (
        /* Colapsado por omisión, también en pantalla de PC: al entrar, lo que
           tiene que verse es el calendario, no cuatro tarjetas de cifras. El
           propio resumen lleva los números, así que no hay que abrirlo para
           saber si algo va mal. */
        <details className="tarjeta resumen-plegable seccion-color naranja">
          <summary>
            <span className="titulo">Resumen del periodo</span>
            <span className="cifras-resumen">
              {resumen.totalShifts} turnos
              {resumen.understaffed > 0 && (
                <span className="etiqueta faltante">{resumen.understaffed} incompletos</span>
              )}
              {resumen.critical > 0 && (
                <span className="etiqueta critico">{resumen.critical} críticos</span>
              )}
              {resumen.cancellations > 0 && <span>{resumen.cancellations} cancelaciones</span>}
            </span>
          </summary>

          <div className="resumen">
          <div className="metrica">
            <span className="cifra">{resumen.totalShifts}</span>
            <span className="rotulo">turnos en el periodo</span>
          </div>
          <div className={`metrica ${resumen.understaffed > 0 ? 'atencion' : ''}`}>
            <span className="cifra">{resumen.understaffed}</span>
            <span className="rotulo">les falta una persona</span>
          </div>
          <div className={`metrica ${resumen.critical > 0 ? 'alerta' : ''}`}>
            <span className="cifra">{resumen.critical}</span>
            <span className="rotulo">con una o menos</span>
          </div>
          <div className="metrica">
            <span className="cifra">{resumen.cancellations}</span>
            <span className="rotulo">cancelaciones</span>
          </div>
          </div>
        </details>
      )}

      {cargando && <p className="tenue">Cargando…</p>}
      
      {!cargando && vista === 'lista' && (
        <>
          {datos?.days.length === 0 && (
            <div className="aviso atencion">
              No hay turnos generados en este periodo. Genera el calendario del mes desde la
              pestaña Calendario.
            </div>
          )}

          {datos?.days.map((dia) => (
            <div key={dia.date} className="tarjeta dia seccion-color verde">
              <CabeceraDia
                dia={dia}
                vigentes={vigentes(dia)}
                onCancelarDia={(turnos) => setCancelandoTurnos({ etiquetaDia: dia.label, turnos })}
              />
              {dia.shifts.map((turno) => (
                <TurnoDetalle
                  key={turno.id}
                  turno={turno}
                  etiquetaDia={dia.label}
                  historialAbierto={historialDe === turno.id}
                  onAlternarHistorial={() =>
                    setHistorialDe(historialDe === turno.id ? null : turno.id)
                  }
                  onCancelar={abrirCancelacion(turno, `${dia.label}, ${rangoTurno(turno)}`)}
                  onAgregar={() => setAgregando(turno)}
                  onCancelarTurno={() =>
                    setCancelandoTurnos({ etiquetaDia: dia.label, turnos: [turno] })
                  }
                  onReactivar={() => setReactivando({ etiquetaDia: dia.label, turno })}
                />
              ))}
            </div>
          ))}
        </>
      )}

      {cancelando && (
        <CancelarDialogo
          nombre={cancelando.nombre}
          conyuge={cancelando.conyuge}
          pasado={cancelando.pasado}
          turno={cancelando.turno}
          motivos={CANCEL_REASONS}
          onCancelar={cancelar}
          onCerrar={() => setCancelando(null)}
        />
      )}

      {cancelandoTurnos && (
        <CancelarTurnoDialogo
          etiquetaDia={cancelandoTurnos.etiquetaDia}
          turnos={cancelandoTurnos.turnos}
          onCancelar={cancelarTurnos}
          onCerrar={() => setCancelandoTurnos(null)}
        />
      )}

      {reactivando && (
        <ReactivarTurnoDialogo
          etiquetaDia={reactivando.etiquetaDia}
          turno={reactivando.turno}
          onReactivar={reactivar}
          onCerrar={() => setReactivando(null)}
        />
      )}

      {agregando && (
        <AgregarParticipante
          locationId={locationId}
          shift={agregando}
          cargarCandidatos={cargarCandidatos}
          onAgregar={agregar}
          onAgregarExterno={agregarExterno}
          onCerrar={() => setAgregando(null)}
        />
      )}
    </section>
  );
}

/**
 * Título del día con su acción de cancelarlo entero.
 *
 * El botón solo aparece con dos o más turnos vigentes: con uno solo, «Cancelar
 * turno» dentro del turno hace lo mismo y no hace falta duplicarlo.
 */
function CabeceraDia({
  dia,
  vigentes,
  onCancelarDia,
}: {
  dia: DashboardDay;
  vigentes: DashboardShift[];
  onCancelarDia: (turnos: DashboardShift[]) => void;
}) {
  return (
    <div className="dia-cabecera">
      <h3>{dia.label}</h3>
      {vigentes.length > 1 && (
        <button className="accion contorno-peligro" onClick={() => onCancelarDia(vigentes)}>
          Cancelar todo el día
        </button>
      )}
    </div>
  );
}
