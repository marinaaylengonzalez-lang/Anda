// Avisos de errores: si una página o acción falla en el servidor, llega un email a ALERTAS_EMAIL (solo servidor).
// Sin datos personales: solo la ruta, el tipo de error y un código para buscarlo en los registros de Vercel.
import type { Instrumentation } from 'next'

const enviados = new Map<string, number>()
const ESPERA = 15 * 60 * 1000 // el mismo error se avisa como mucho cada 15 minutos por servidor

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const para = process.env.ALERTAS_EMAIL
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV !== 'production' || !para) return
  const e = err as Error & { digest?: string }
  const ruta = request.path.split('?')[0].slice(0, 200)
  const clave = `${ruta}|${e.name}|${(e.message ?? '').slice(0, 80)}`
  const ahora = Date.now()
  if (ahora - (enviados.get(clave) ?? 0) < ESPERA) return
  enviados.set(clave, ahora)
  if (enviados.size > 200) enviados.clear()
  try {
    const { enviarEmail } = await import('./lib/email')
    await enviarEmail({
      para,
      asunto: `Error en RentalMundo: ${ruta}`,
      titulo: 'Hubo un error en la web',
      lineas: [
        `Dónde: ${request.method} ${ruta} (${context.routeType}, ${context.routePath})`,
        `Qué: ${e.name}: ${(e.message ?? '').slice(0, 300)}`,
        `Código para buscar en Vercel → Logs: ${e.digest ?? 'sin código'}`,
        `Cuándo: ${new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}`,
      ],
    })
  } catch { /* un aviso que falla no puede romper nada */ }
}
