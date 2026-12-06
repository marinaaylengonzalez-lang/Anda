import Link from 'next/link'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'
import Escenas from '@/components/Escenas'
import Buscador from '@/components/Buscador'
import TarjetaAlojamiento, { type Resultado } from '@/components/TarjetaAlojamiento'
import { Simbolos, Flotantes, Llave, Montana, Cabana } from '@/components/Dibujos'
import { supabaseServidor } from '@/lib/supabase'
import { getCambio, getProvincias, getTipos } from '@/lib/datos'
import { textos, tipoEn } from '@/lib/idioma'


const DESTINOS = [
  { n: 'Cataratas del Iguazú', p: 'Misiones', c: 'Puerto Iguazú' }, { n: 'Bariloche', p: 'Río Negro', c: 'Bariloche' },
  { n: 'Mendoza', p: 'Mendoza' }, { n: 'Quebrada de Humahuaca', p: 'Jujuy' }, { n: 'Salta', p: 'Salta' },
  { n: 'El Calafate', p: 'Santa Cruz', c: 'El Calafate' }, { n: 'Mar del Plata', p: 'Buenos Aires', c: 'Mar del Plata' },
  { n: 'Sierras de Córdoba', p: 'Córdoba' }, { n: 'Ciudad de Buenos Aires', p: 'Ciudad Autónoma de Buenos Aires' },
]

const escena = (bg: string, fg: string, ac: string) => ({ ['--bg-e' as string]: bg, ['--fg-e' as string]: fg, ['--ac-e' as string]: ac })

export default async function Inicio() {
  const sb = await supabaseServidor()
  const { l, t } = await textos()
  const [provincias, tipos, destacados, cambio] = await Promise.all([
    getProvincias(sb),
    getTipos(sb),
    sb.rpc('buscar_alojamientos', { p_limite: 8 }).then((r) => (r.data ?? []) as Resultado[]),
    getCambio(sb),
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
              <h1 id="t1" style={{ fontSize: 'clamp(34px,4.8vw,56px)', fontWeight: 800, fontStretch: '112%' }}>{t({ es: 'Reservá directo con el alojamiento. Sin comisiones de por medio.', en: 'Book directly with your host. No commissions in between.', pt: 'Reserve direto com a hospedagem. Sem comissões no meio.' })}</h1>
              <p style={{ fontSize: 'clamp(18px,1.6vw,21px)', opacity: 0.88 }}>{t({ es: 'Descubrí. Viajá. Reservá.', en: 'Discover. Travel. Book.', pt: 'Descubra. Viaje. Reserve.' })}</p>
            </div>
            <p>{t({ es: 'Las grandes plataformas le cobran cerca del 15% de cada reserva al alojamiento, y ese costo suele terminar en tu tarifa. En ANDÁ no existe esa comisión: hablás directo con quien te recibe y le pagás a él, por eso puede darte su mejor precio.', en: 'Big booking sites charge hosts around 15% of every booking, and that cost usually ends up in your rate. ANDÁ charges no commission: you talk directly to your host and pay them, so they can give you their best price.', pt: 'As grandes plataformas cobram da hospedagem cerca de 15% de cada reserva, e esse custo costuma ir parar na sua tarifa. Na ANDÁ não existe essa comissão: você fala direto com quem te recebe e paga a ele, por isso ele pode te dar o melhor preço.' })}</p>
            <Buscador provincias={provincias} tipos={tipos} />
          </div>
        </section>

        <section className="banda banda-e" id="por-que" data-bg="#F4F6F5" data-fg="#25332F" style={escena('#F4F6F5', '#25332F', '#43B99B')} aria-labelledby="tpq">
          <div className="ancho">
            <div className="cabeza"><div>
              <h2 id="tpq" className="titulo">{t({ es: '¿Por qué en ANDÁ puede salirte más barato?', en: 'Why can ANDÁ be cheaper?', pt: 'Por que na ANDÁ pode sair mais barato?' })}</h2>
              <p>{t({ es: 'Porque nadie se queda con una parte de tu reserva. Los alojamientos le pagan a ANDÁ un plan fijo por mes, no un porcentaje de lo que vos pagás.', en: 'Because nobody takes a cut of your booking. Hosts pay ANDÁ a fixed monthly plan, not a percentage of what you pay.', pt: 'Porque ninguém fica com uma parte da sua reserva. As hospedagens pagam à ANDÁ um plano mensal fixo, não uma porcentagem do que você paga.' })}</p>
            </div></div>
            <div className="planes">
              <article className="tarjeta"><p className="titulo" style={{ margin: 0 }}>0%</p><h3 className="subtitulo">{t({ es: 'Sin comisión por reserva', en: 'No booking commission', pt: 'Sem comissão por reserva' })}</h3><p>{t({ es: 'El alojamiento cobra el 100% de lo que pagás. No tiene que inflar la tarifa para cubrir a un intermediario.', en: 'Your host receives 100% of what you pay. No need to inflate the rate to cover a middleman.', pt: 'A hospedagem recebe 100% do que você paga. Não precisa inflar a tarifa para cobrir um intermediário.' })}</p></article>
              <article className="tarjeta"><p className="titulo" style={{ margin: 0 }}>1 a 1</p><h3 className="subtitulo">{t({ es: 'Contacto directo', en: 'Direct contact', pt: 'Contato direto' })}</h3><p>{t({ es: 'Escribile por WhatsApp a quien te recibe: preguntás, consultás y acordás sin pasar por un call center.', en: 'Message your host on WhatsApp: ask, check and agree on details without any call center.', pt: 'Fale pelo WhatsApp com quem te recebe: pergunte, consulte e combine sem passar por call center.' })}</p></article>
              <article className="tarjeta"><p className="titulo" style={{ margin: 0 }}>24</p><h3 className="subtitulo">{t({ es: 'Todo el país', en: 'All of Argentina', pt: 'Toda a Argentina' })}</h3><p>{t({ es: 'Alojamientos de las 23 provincias y la Ciudad de Buenos Aires, de la cabaña rural al hotel boutique.', en: 'Places in all 23 provinces and Buenos Aires City, from country cabins to boutique hotels.', pt: 'Hospedagens nas 23 províncias e na Cidade de Buenos Aires, do chalé rural ao hotel boutique.' })}</p></article>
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
              <h2 id="t2" className="titulo">{t({ es: 'Un país entero para recorrer', en: 'A whole country to explore', pt: 'Um país inteiro para percorrer' })}</h2>
              <p>{t({ es: 'De las Cataratas a la Patagonia, de la Quebrada a la costa atlántica: buscá por provincia o ciudad y encontrá dónde dormir en cada parada del viaje.', en: 'From Iguazú Falls to Patagonia, from the Quebrada to the Atlantic coast: search by province or city and find a place for every stop of your trip.', pt: 'Das Cataratas à Patagônia, da Quebrada ao litoral atlântico: busque por província ou cidade e encontre onde dormir em cada parada da viagem.' })}</p>
            </div>
            <ul style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: 0, padding: 0, listStyle: 'none' }} aria-label={t({ es: 'Destinos populares', en: 'Popular destinations', pt: 'Destinos populares' })}>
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
              <h2 id="t3" className="titulo">{t({ es: 'Del hotel boutique al glamping en la montaña', en: 'From boutique hotels to mountain glamping', pt: 'Do hotel boutique ao glamping na montanha' })}</h2>
              <p>{t({ es: 'Elegí cómo querés quedarte y te mostramos solo lo que coincide.', en: 'Choose how you want to stay and we’ll show you only what fits.', pt: 'Escolha como quer se hospedar e mostramos só o que combina.' })}</p>
            </div>
            <ul style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: 0, padding: 0, listStyle: 'none' }} aria-label={t({ es: 'Buscar por tipo de alojamiento', en: 'Search by type of stay', pt: 'Buscar por tipo de hospedagem' })}>
              {tipos.slice(0, 12).map((x) => (
                <li key={x.code}><Link className="btn linea chico" href={`/alojamientos?tipo=${x.code}`}>{tipoEn(l, x.code)}</Link></li>
              ))}
            </ul>
          </div>
        </section>

        <section className="banda banda-e" data-bg="#FFFFFF" data-fg="#25332F" style={escena('#FFFFFF', '#25332F', '#43B99B')} aria-labelledby="t4">
          <div className="ancho">
            <div className="cabeza"><div><h2 id="t4" className="titulo">{t({ es: 'Alojamientos en ANDÁ', en: 'Places on ANDÁ', pt: 'Hospedagens na ANDÁ' })}</h2><p>{t({ es: 'Los últimos alojamientos que se sumaron. Los destacados están marcados como tales.', en: 'The latest places to join. Featured ones are labeled.', pt: 'As últimas hospedagens que entraram. As em destaque estão marcadas.' })}</p></div>
              <Link className="btn oscuro" href="/alojamientos">{t({ es: 'Ver todos', en: 'See all', pt: 'Ver todas' })}</Link></div>
            {destacados.length ? (
              <div className="grilla">{destacados.map((a) => <TarjetaAlojamiento key={a.slug} a={a} l={l} cambio={cambio?.ars_per_usd} />)}</div>
            ) : (
              <div className="vacio"><h3 className="subtitulo">Estamos sumando los primeros alojamientos</h3><p>Muy pronto vas a encontrar acá hoteles, cabañas y departamentos de todo el país. ¿Tenés uno? Podés ser de los primeros.</p><Link className="btn oscuro" href="/publicar-alojamiento">Sumá tu alojamiento</Link></div>
            )}
          </div>
        </section>

        <section className="banda banda-e" id="beneficios" data-bg="#153A37" data-fg="#F4F6F5" style={escena('#153A37', '#F4F6F5', '#E3A65A')} aria-labelledby="tben">
          <div className="ancho" style={{ display: 'grid', gap: 24 }}>
            <div className="cabeza"><div><h2 id="tben" className="titulo">{t({ es: 'Reservá como quieras. Con cuenta, pagás menos.', en: 'Book however you like. With an account, you pay less.', pt: 'Reserve como quiser. Com conta, você paga menos.' })}</h2>
              <p>{t({ es: 'Podés pedir tu reserva sin registrarte: alcanza con tu nombre, email y teléfono. Con tu cuenta ANDÁ gratis sumás beneficios.', en: 'You can request a booking without signing up: just your name, email and phone. A free ANDÁ account adds perks.', pt: 'Você pode pedir sua reserva sem se cadastrar: basta nome, e-mail e telefone. Com sua conta ANDÁ grátis, você ganha benefícios.' })}</p></div>
              <Link className="btn ambar" href="/registro">{t({ es: 'Crear mi cuenta gratis', en: 'Create my free account', pt: 'Criar minha conta grátis' })}</Link></div>
            <ul className="beneficios">
              <li><b>{t({ es: 'Descuentos exclusivos', en: 'Exclusive discounts', pt: 'Descontos exclusivos' })}</b>{t({ es: 'Muchos alojamientos le hacen un precio especial a quien reserva con cuenta ANDÁ. Buscá el sello en cada tarjeta.', en: 'Many hosts give a special price to guests booking with an ANDÁ account. Look for the badge on each card.', pt: 'Muitas hospedagens dão preço especial a quem reserva com conta ANDÁ. Procure o selo em cada card.' })}</li>
              <li><b>{t({ es: 'Todas tus reservas juntas', en: 'All your bookings in one place', pt: 'Todas as suas reservas juntas' })}</b>{t({ es: 'Seguí el estado de cada pedido y escribile al alojamiento desde un solo lugar.', en: 'Track every request and message your hosts from one place.', pt: 'Acompanhe cada pedido e fale com a hospedagem de um só lugar.' })}</li>
              <li><b>{t({ es: 'Opiniones verificadas', en: 'Verified reviews', pt: 'Avaliações verificadas' })}</b>{t({ es: 'Después de tu estadía contás cómo te fue. Solo opina quien se alojó de verdad.', en: 'After your stay, tell others how it went. Only real guests can review.', pt: 'Depois da estadia, conte como foi. Só avalia quem se hospedou de verdade.' })}</li>
              <li><b>{t({ es: 'Sin comisiones', en: 'No commissions', pt: 'Sem comissões' })}</b>{t({ es: 'Lo que pagás va completo al alojamiento: por eso en ANDÁ suele salir más barato.', en: 'Everything you pay goes to your host: that’s why ANDÁ is often cheaper.', pt: 'Tudo o que você paga vai para a hospedagem: por isso na ANDÁ costuma sair mais barato.' })}</li>
            </ul>
            <p className="chica" style={{ margin: 0 }}>{t({ es: '¿Reservaste sin cuenta?', en: 'Booked without an account?', pt: 'Reservou sem conta?' })} <Link href="/mi-reserva">{t({ es: 'Seguí tu reserva con el código', en: 'Track it with your code', pt: 'Acompanhe com o código' })}</Link>{t({ es: '. Si después creás tu cuenta con el mismo email, aparece sola.', en: '. If you later create an account with the same email, it shows up automatically.', pt: '. Se depois criar sua conta com o mesmo e-mail, ela aparece sozinha.' })}</p>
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
