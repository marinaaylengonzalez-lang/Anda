'use client'
import { useEffect, useState } from 'react'
import { activarAvisos, desactivarAvisos } from '@/app/business/acciones'

type Estado = 'cargando' | 'no-soporta' | 'bloqueado' | 'activo' | 'inactivo'
const aBytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0))

/** Activa en este celular o compu el aviso de reservas nuevas (notificación del sistema). */
export default function AvisosCelular({ clave }: { clave: string | null }) {
  const [estado, setEstado] = useState<Estado>('cargando')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    if (!clave || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { setEstado('no-soporta'); return }
    if (Notification.permission === 'denied') { setEstado('bloqueado'); return }
    navigator.serviceWorker.register('/sw.js')
      .then((reg) => reg.pushManager.getSubscription())
      .then((s) => setEstado(s ? 'activo' : 'inactivo'))
      .catch(() => setEstado('no-soporta'))
  }, [clave])

  async function activar() {
    setOcupado(true); setError('')
    try {
      if ((await Notification.requestPermission()) !== 'granted') { setEstado('bloqueado'); return }
      const reg = await navigator.serviceWorker.ready
      const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(clave!) })
      const r = await activarAvisos(s.endpoint)
      if (r?.error) { await s.unsubscribe(); setError(r.error) } else setEstado('activo')
    } catch { setError('No pudimos activar los avisos en este navegador.') } finally { setOcupado(false) }
  }

  async function desactivar() {
    setOcupado(true)
    try {
      const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
      if (s) { await desactivarAvisos(s.endpoint); await s.unsubscribe() }
      setEstado('inactivo')
    } finally { setOcupado(false) }
  }

  if (estado === 'cargando' || estado === 'no-soporta') return estado === 'no-soporta' && clave
    ? <p className="chica" style={{ margin: 0 }}>Para recibir avisos de reservas nuevas en el iPhone, primero instalá la app (Safari → Compartir → Agregar a inicio) y abrila desde ahí.</p>
    : null
  return (
    <section className="tarjeta avisos-cel" aria-labelledby="t-avisos">
      <div>
        <h2 id="t-avisos" style={{ fontSize: 17, margin: 0 }}>{estado === 'activo' ? 'Avisos de reservas activados' : 'Enterate al instante de cada reserva'}</h2>
        <p className="chica" style={{ margin: '4px 0 0' }}>
          {estado === 'activo' ? 'Este dispositivo te avisa cada vez que entra una reserva o solicitud.'
            : estado === 'bloqueado' ? 'Los avisos están bloqueados en este navegador. Habilitalos en los ajustes del sitio (candado junto a la dirección) y volvé a esta pantalla.'
              : 'Recibí una notificación en este celular o compu cuando entra una reserva, aunque no tengas el panel abierto.'}
        </p>
        {error && <p className="aviso error" role="alert" style={{ marginTop: 8 }}>{error}</p>}
      </div>
      {estado === 'inactivo' && <button className="btn chico" type="button" onClick={activar} disabled={ocupado}>{ocupado ? 'Activando…' : 'Activar avisos'}</button>}
      {estado === 'activo' && <button className="btn linea chico" type="button" onClick={desactivar} disabled={ocupado}>Desactivar</button>}
    </section>
  )
}
