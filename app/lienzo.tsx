'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { toBlob } from 'html-to-image';
import { errorMessage } from '@/lib/errors';

/**
 * Ancho real de cada imagen. WhatsApp reduce lo que pasa de ~1600 px, y por
 * debajo de 1000 los teléfonos dejan de leerse sin zoom; 1080 es el punto medio.
 */
const ANCHO_LIENZO = 1080;

/** Vista previa escalada al ancho disponible, con sus botones de descarga. */
export function Lienzo({
  titulo,
  tituloAlCompartir,
  archivo,
  variante,
  abiertoAlInicio = true,
  children,
}: {
  titulo: string;
  /** Nombre que ve la hoja de compartir del teléfono. */
  tituloAlCompartir: string;
  archivo: string;
  /** Clase extra del lienzo; cambia el color de la imagen. */
  variante?: 'fin-de-semana';
  /** El fin de semana, que es el que más se busca, arranca abierto. */
  abiertoAlInicio?: boolean;
  children: ReactNode;
}) {
  const nodo = useRef<HTMLDivElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(1);
  const [alto, setAlto] = useState(0);
  const [trabajando, setTrabajando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const [abierto, setAbierto] = useState(abiertoAlInicio);

  useLayoutEffect(() => {
    const medir = () => {
      if (!marco.current || !nodo.current) return;
      const nueva = Math.min(1, marco.current.clientWidth / ANCHO_LIENZO);
      setEscala(nueva);
      setAlto(nodo.current.offsetHeight * nueva);
    };
    medir();
    const observador = new ResizeObserver(medir);
    if (marco.current) observador.observe(marco.current);
    if (nodo.current) observador.observe(nodo.current);
    return () => observador.disconnect();
  }, []);

  async function imagen(): Promise<File> {
    if (!nodo.current) throw new Error('La imagen todavía no está lista');
    const blob = await toBlob(nodo.current, {
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      width: ANCHO_LIENZO,
    });
    if (!blob) throw new Error('No se pudo generar la imagen');
    return new File([blob], archivo, { type: 'image/png' });
  }

  async function descargar() {
    setTrabajando(true);
    setFallo(null);
    try {
      const file = await imagen();
      const url = URL.createObjectURL(file);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = archivo;
      enlace.click();
      URL.revokeObjectURL(url);
    } catch (problem) {
      setFallo(errorMessage(problem, 'No se pudo generar la imagen'));
    } finally {
      setTrabajando(false);
    }
  }

  // En el teléfono, compartir abre directo la hoja para mandarla a WhatsApp.
  const puedeCompartir =
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [new File([], archivo, { type: 'image/png' })] });

  async function compartir() {
    setTrabajando(true);
    setFallo(null);
    try {
      const file = await imagen();
      await navigator.share({ files: [file], title: tituloAlCompartir });
    } catch (problem) {
      // Cerrar la hoja de compartir no es un error.
      if (problem instanceof DOMException && problem.name === 'AbortError') return;
      setFallo(errorMessage(problem, 'No se pudo compartir la imagen'));
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <div className="tarjeta rol-tarjeta">
      <div className="rol-acciones">
        <button
          type="button"
          className={`rol-plegar ${abierto ? 'abierto' : ''}`}
          onClick={() => setAbierto((valor) => !valor)}
          aria-expanded={abierto}
        >
          <span className="chevron" aria-hidden="true" />
          <h2 style={{ margin: 0 }}>{titulo}</h2>
        </button>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {puedeCompartir && (
            <button onClick={() => void compartir()} disabled={trabajando}>
              Compartir
            </button>
          )}
          <button className="primario" onClick={() => void descargar()} disabled={trabajando}>
            {trabajando ? 'Generando…' : 'Descargar PNG'}
          </button>
        </div>
      </div>
      {fallo && <p className="aviso">{fallo}</p>}
      {/* Cerrado se pliega a altura cero y no con `display: none`: la imagen se
          genera de este mismo nodo, y sin maquetar saldría en blanco. Así se
          puede descargar o compartir sin abrirla. */}
      <div
        ref={marco}
        className={`rol-marco ${abierto ? '' : 'cerrado'}`}
        style={{ height: abierto ? alto || undefined : 0 }}
        aria-hidden={!abierto}
      >
        <div style={{ transform: `scale(${escala})`, transformOrigin: 'top left', width: ANCHO_LIENZO }}>
          <div ref={nodo} className={`rol-lienzo ${variante ?? ''}`}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PieDeImagen() {
  const fecha = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  return <footer className="rol-pie">Actualizado el {fecha}</footer>;
}
