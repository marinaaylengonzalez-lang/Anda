import Link from 'next/link'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'
import Escenas from '@/components/Escenas'
import Buscador from '@/components/Buscador'
import TarjetaAlojamiento, { type Resultado } from '@/components/TarjetaAlojamiento'
import { Simbolos, Flotantes, Llave, Montana, Cabana } from '@/components/Dibujos'
import { supabaseServidor } from '@/lib/supabase'
import { getProvincias, getTipos } from '@/lib/datos'


const DESTINOS = [
  { n: 'Cataratas del Iguazú', p: 'Misiones', c: 'Puerto Iguazú' }, { n: 'Bariloche', p: 'Río Negro', c: 'Bariloche' },
  { n: 'Mendoza', p: 'Mendoza' }, { n: 'Quebrada de Humahuaca', p: 'Jujuy' }, { n: 'Salta', p: 'Salta' },
  { n: 'El Calafate', p: 'Santa Cruz', c: 'El Calafate' }, { n: 'Mar del Plata', p: 'Buenos Aires', c: 'Mar del Plata' },
  { n: 'Sierras de Córdoba', p: 'Córdoba' }, { n: 'Ciudad de Buenos Aires', p: 'Ciudad Autónoma de Buenos Aires' },
]

const escena = (bg: string, fg: string, ac: string) => ({ ['--bg-e' as string]: bg, ['--fg-e' as string]: fg, ['--ac-e' as string]: ac })

export default async function Inicio() {
  const sb = await supabaseServidor()
  const [provincias, tipos, destacados] = await Promise.all([
    getProvincias(sb),
    getTipos(sb),
    sb.rpc('buscar_alojamientos', { p_limite: 8 }).then((r) => (r.data ?? []) as Resultado[]),
  ])
  const idProv = (nombre: string) => provincias.find((p) => p.name === nombre)?.id

  return (
    <>
      <Simbolos />
      <Escenas />
      <Encabezado flotante />
      <main>
        <section className="escena" data-bg="#153A37" data-fg="#F4F6F5" style={escena('#153A37', '#F4F6F5', '#43B99B')} aria-labelledby="t1">
          <div className="escenario">
            <p className="gigante" aria-hidden="true" style={{ ['--gs' as string]: 'clamp(6rem,26vw,25rem)' }} data-v="0.18">ANDÁ</p>
            <Llave />
            <Flotantes lista={[
              { top: '8%', left: '9%', w: 120, c: '#2E7C6C', v: 0.55, tipo: 'hoja' },
              { bottom: '6%', right: '8%', w: 150, c: '#43B99B', v: -0.4, frente: true, tipo: 'hoja', espejo: true },
              { top: '18%', right: '18%', w: 74, v: 0.9, frente: true, tipo: 'mariposa' },
              { top: '50%', left: '4%', w: 110, c: '#2B6A60', v: -0.6, tipo: 'nube' },
            ]} />
          </div>
          <div className="info">
            <div>
              <h1 id="t1" style={{ fontSize: 'clamp(34px,4.8vw,56px)', fontWeight: 800, fontStretch: '112%' }}>Reservá directo con el alojamiento. Sin comisiones de por medio.</h1>
              <p style={{ fontSize: 'clamp(18px,1.6vw,21px)', opacity: 0.88 }}>Descubrí. Viajá. Reservá.</p>
            </div>
            <p>Las grandes plataformas le cobran cerca del 15% de cada reserva al alojamiento, y ese costo suele terminar en tu tarifa. En ANDÁ no existe esa comisión: hablás directo con quien te recibe y le pagás a él, por eso puede darte su mejor precio.</p>
            <Buscador provincias={provincias} tipos={tipos} />
          </div>
        </section>

        <section className="banda banda-e" id="por-que" data-bg="#F4F6F5" data-fg="#25332F" style={escena('#F4F6F5', '#25332F', '#43B99B')} aria-labelledby="tpq">
          <div className="ancho">
            <div className="cabeza"><div>
              <h2 id="tpq" className="titulo">¿Por qué en ANDÁ puede salirte más barato?</h2>
              <p>Porque nadie se queda con una parte de tu reserva. Los alojamientos le pagan a ANDÁ un plan fijo por mes, no un porcentaje de lo que vos pagás.</p>
            </div></div>
            <div className="planes">
              <article className="tarjeta"><p className="titulo" style={{ margin: 0 }}>0%</p><h3 className="subtitulo">Sin comisión por reserva</h3><p>El alojamiento cobra el 100% de lo que pagás. No tiene que inflar la tarifa para cubrir a un intermediario.</p></article>
              <article className="tarjeta"><p className="titulo" style={{ margin: 0 }}>1 a 1</p><h3 className="subtitulo">Contacto directo</h3><p>Escribile por WhatsApp a quien te recibe: preguntás, consultás y acordás sin pasar por un call center.</p></article>
              <article className="tarjeta"><p className="titulo" style={{ margin: 0 }}>24</p><h3 className="subtitulo">Todo el país</h3><p>Alojamientos de las 23 provincias y la Ciudad de Buenos Aires, de la cabaña rural al hotel boutique.</p></article>
            </div>
          </div>
        </section>

        <section className="escena" id="destinos" data-bg="#43B99B" data-fg="#153A37" style={escena('#43B99B', '#153A37', '#F4F6F5')} aria-labelledby="t2">
          <div className="escenario">
            <p className="gigante" aria-hidden="true" style={{ ['--gs' as string]: 'clamp(5rem,21vw,20rem)' }} data-v="0.18">VIAJÁ</p>
            <Montana />
            <Flotantes lista={[
              { top: '10%', left: '8%', w: 120, c: '#FFFFFF', v: 0.5, tipo: 'nube' },
              { top: '26%', right: '6%', w: 90, c: '#E8F7F2', v: -0.5, frente: true, tipo: 'nube' },
              { bottom: '4%', right: '12%', w: 140, c: '#153A37', v: -0.35, frente: true, tipo: 'hoja', espejo: true },
            ]} />
          </div>
          <div className="info">
            <div>
              <h2 id="t2" className="titulo">Un país entero para recorrer</h2>
              <p>De las Cataratas a la Patagonia, de la Quebrada a la costa atlántica: buscá por provincia o ciudad y encontrá dónde dormir en cada parada del viaje.</p>
            </div>
            <ul style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: 0, padding: 0, listStyle: 'none' }} aria-label="Destinos populares">
              {DESTINOS.map((d) => {
                const q = new URLSearchParams({ ...(idProv(d.p) ? { provincia: String(idProv(d.p)) } : {}), ...(d.c ? { ciudad: d.c } : {}) })
                return (
                  <li key={d.n}><Link href={`/alojamientos?${q}`} style={{ display: 'grid', padding: '10px 16px', borderRadius: 18, background: 'rgba(21,58,55,.1)', border: '1.5px solid rgba(21,58,55,.25)', textDecoration: 'none' }}>
                    <strong style={{ fontSize: 16 }}>{d.n}</strong><span style={{ fontSize: 13 }}>{d.p}</span>
                  </Link></li>
                )
              })}
            </ul>
          </div>
        </section>

        <section className="escena" id="categorias" data-bg="#F4F6F5" data-fg="#25332F" style={escena('#F4F6F5', '#25332F', '#D7E3DF')} aria-labelledby="t3">
          <div className="escenario">
            <p className="gigante" aria-hidden="true" style={{ ['--gs' as string]: 'clamp(4rem,15vw,15rem)' }} data-v="0.18">QUEDATE</p>
            <Cabana />
            <Flotantes lista={[
              { top: '6%', left: '10%', w: 130, c: '#43B99B', v: 0.5, tipo: 'hoja' },
              { bottom: '2%', right: '6%', w: 170, c: '#2E7C6C', v: -0.45, frente: true, tipo: 'hoja', espejo: true },
              { top: '24%', right: '16%', w: 56, v: 0.85, frente: true, tipo: 'mariposa' },
            ]} />
          </div>
          <div className="info">
            <div>
              <h2 id="t3" className="titulo">Del hotel boutique al glamping en la montaña</h2>
              <p>Elegí cómo querés quedarte y te mostramos solo lo que coincide.</p>
            </div>
            <ul style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: 0, padding: 0, listStyle: 'none' }} aria-label="Buscar por tipo de alojamiento">
              {tipos.slice(0, 12).map((t) => (
                <li key={t.code}><Link className="btn linea chico" href={`/alojamientos?tipo=${t.code}`}>{t.name}</Link></li>
              ))}
            </ul>
          </div>
        </section>

        <section className="banda banda-e" data-bg="#FFFFFF" data-fg="#25332F" style={escena('#FFFFFF', '#25332F', '#43B99B')} aria-labelledby="t4">
          <div className="ancho">
            <div className="cabeza"><div><h2 id="t4" className="titulo">Alojamientos en ANDÁ</h2><p>Los últimos alojamientos que se sumaron. Los destacados están marcados como tales.</p></div>
              <Link className="btn oscuro" href="/alojamientos">Ver todos</Link></div>
            {destacados.length ? (
              <div className="grilla">{destacados.map((a) => <TarjetaAlojamiento key={a.slug} a={a} />)}</div>
            ) : (
              <div className="vacio"><h3 className="subtitulo">Estamos sumando los primeros alojamientos</h3><p>Muy pronto vas a encontrar acá hoteles, cabañas y departamentos de todo el país. ¿Tenés uno? Podés ser de los primeros.</p><Link className="btn oscuro" href="/publicar-alojamiento">Sumá tu alojamiento</Link></div>
            )}
          </div>
        </section>

        <section className="banda banda-e" id="beneficios" data-bg="#153A37" data-fg="#F4F6F5" style={escena('#153A37', '#F4F6F5', '#E3A65A')} aria-labelledby="tben">
          <div className="ancho" style={{ display: 'grid', gap: 24 }}>
            <div className="cabeza"><div><h2 id="tben" className="titulo">Reservá como quieras. Con cuenta, pagás menos.</h2>
              <p>Podés pedir tu reserva sin registrarte: alcanza con tu nombre, email y teléfono. Con tu cuenta ANDÁ gratis sumás beneficios.</p></div>
              <Link className="btn ambar" href="/registro">Crear mi cuenta gratis</Link></div>
            <ul className="beneficios">
              <li><b>Descuentos exclusivos</b>Muchos alojamientos le hacen un precio especial a quien reserva con cuenta ANDÁ. Buscá el sello en cada tarjeta.</li>
              <li><b>Todas tus reservas juntas</b>Seguí el estado de cada pedido y escribile al alojamiento desde un solo lugar.</li>
              <li><b>Opiniones verificadas</b>Después de tu estadía contás cómo te fue. Solo opina quien se alojó de verdad.</li>
              <li><b>Sin comisiones</b>Lo que pagás va completo al alojamiento: por eso en ANDÁ suele salir más barato.</li>
            </ul>
            <p className="chica" style={{ margin: 0 }}>¿Reservaste sin cuenta? <Link href="/mi-reserva">Seguí tu reserva con el código</Link>. Si después creás tu cuenta con el mismo email, aparece sola.</p>
          </div>
        </section>

        <section className="banda banda-e" data-bg="#25332F" data-fg="#F4F6F5" style={escena('#25332F', '#F4F6F5', '#E3A65A')} aria-labelledby="t5">
          <div className="ancho" style={{ display: 'flex', flexWrap: 'wrap', gap: 24, justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ maxWidth: 680 }}><h2 id="t5" className="titulo">¿Tenés un hotel, cabaña o alojamiento?</h2>
              <p>Que aparezca tu alojamiento en ANDÁ gratis. Cuando quieras recibir consultas y reservas, elegís un plan mensual fijo y te quedás con el 100% de cada reserva.</p></div>
            <Link className="btn ambar" href="/publicar-alojamiento" style={{ minHeight: 56, fontSize: 17 }}>Que aparezca mi alojamiento</Link>
          </div>
        </section>
      </main>
      <Pie />
    </>
  )
}
