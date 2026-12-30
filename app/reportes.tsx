'use client';

import { useState, type ComponentType } from 'react';
import type { Location } from '@/lib/types';
import { ReporteAusencias } from './reporte-ausencias';
import { ReporteParticipacion } from './reporte-participacion';
import { ReporteTurnosDisponibles } from './reporte-turnos-disponibles';

/**
 * Catálogo de reportes.
 *
 * Cada reporte es un componente que recibe el punto y arma sus propios
 * controles. Agregar uno es sumar una entrada aquí: el marco no sabe nada de
 * lo que muestra cada uno.
 */
const REPORTES: Array<{
  id: string;
  titulo: string;
  descripcion: string;
  componente: ComponentType<{ locationId: string; location: Location }>;
}> = [
  {
    id: 'participacion',
    titulo: 'Resumen y participación',
    descripcion: 'El resumen del mes y lo que hizo cada persona.',
    componente: ReporteParticipacion,
  },
  {
    id: 'ausencias',
    titulo: 'Ausencias por turno',
    descripcion:
      'Lugares sin cubrir en los turnos, por semana y día de la semana, de uno a doce meses.',
    componente: ReporteAusencias,
  },
  {
    id: 'turnos-disponibles',
    titulo: 'Turnos fijos disponibles',
    descripcion: 'Lugares sin titular, por día y horario, en una imagen lista para compartir.',
    componente: ReporteTurnosDisponibles,
  },
];

export function Reportes({ location }: { location: Location }) {
  const [elegido, setElegido] = useState(REPORTES[0].id);
  const reporte = REPORTES.find((item) => item.id === elegido) ?? REPORTES[0];
  const Componente = reporte.componente;

  return (
    <section>
      <div className="selector-reportes no-imprimir">
        <div className="segmentado" role="group" aria-label="Reporte">
          {REPORTES.map((item) => (
            <button
              key={item.id}
              onClick={() => setElegido(item.id)}
              className={item.id === reporte.id ? 'primario' : ''}
              aria-pressed={item.id === reporte.id}
            >
              {item.titulo}
            </button>
          ))}
        </div>
        <p className="tenue">{reporte.descripcion}</p>
      </div>

      <Componente locationId={location.id} location={location} />
    </section>
  );
}
