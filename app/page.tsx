import type { Metadata } from 'next'
import Link from 'next/link'
import JsonLd from '@/components/JsonLd'
import { alternos, LOCALE, MARCA, OG_IMAGEN, ORGANIZACION, SITIO } from '@/lib/seo'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'
import Escenas from '@/components/Escenas'
import Buscador from '@/components/Buscador'
import BuscarIA from '@/components/BuscarIA'
import TarjetaAlojamiento, { type Resultado } from '@/components/TarjetaAlojamiento'
import { Cabana } from '@/components/Dibujos'
import { supabaseServidor } from '@/lib/supabase'
import { conMoneda, getCambio, getProvincias, getTipos } from '@/lib/datos'
import { textos, tipoEn } from '@/lib/idioma'


type Txt = { es: string; en: string; pt: string }
// Destinos con foto (Pexels, uso libre) en /public/destinos; el resto va como enlace simple
const DESTINOS: { n: string; p: string; c?: string; f?: string; ancho?: boolean; alt?: Txt }[] = [
  { n: 'Cataratas del Iguazú', p: 'Misiones', c: 'Puerto Iguazú', f: 'iguazu-portada-movil', alt: { es: 'Saltos de las Cataratas del Iguazú con un arcoíris', en: 'Iguazú Falls with a rainbow', pt: 'Cataratas do Iguaçu com um arco-íris' } },
  { n: 'Foz do Iguaçu', p: 'Paraná', c: 'Foz do Iguaçu', f: 'iguazu', alt: { es: 'Pasarela del lado brasileño frente a las Cataratas', en: 'Walkway on the Brazilian side of the falls', pt: 'Passarela do lado brasileiro diante das Cataratas' } },
  { n: 'Rio de Janeiro', p: 'Rio de Janeiro', c: 'Rio de Janeiro', f: 'rio-pan-de-azucar', ancho: true, alt: { es: 'Vista de Rio de Janeiro con el Pan de Azúcar y la bahía', en: 'Rio de Janeiro with Sugarloaf Mountain and the bay', pt: 'Vista do Rio de Janeiro com o Pão de Açúcar e a baía' } },
  { n: 'Florianópolis', p: 'Santa Catarina', c: 'Florianópolis', f: 'florianopolis', alt: { es: 'Playa con rocas y morro verde en Florianópolis', en: 'Beach with rocks and a green hill in Florianópolis', pt: 'Praia com pedras e morro verde em Florianópolis' } },
  { n: 'Bariloche', p: 'Río Negro', c: 'Bariloche', f: 'bariloche', alt: { es: 'Cerro nevado sobre un lago en Bariloche', en: 'Snowy peak over a lake in Bariloche', pt: 'Montanha nevada sobre um lago em Bariloche' } },
  { n: 'El Chaltén', p: 'Santa Cruz', c: 'El Chaltén', f: 'el-chalten', alt: { es: 'Ruta recta hacia el cerro Fitz Roy', en: 'Straight road towards Mount Fitz Roy', pt: 'Estrada reta rumo ao monte Fitz Roy' } },
  { n: 'Quebrada de Humahuaca', p: 'Jujuy', f: 'humahuaca', alt: { es: 'Cerros de colores del Hornocal', en: 'Colorful Hornocal mountains', pt: 'Montanhas coloridas do Hornocal' } },
  { n: 'El Calafate', p: 'Santa Cruz', c: 'El Calafate', f: 'el-calafate', alt: { es: 'Frente del glaciar Perito Moreno', en: 'Front of the Perito Moreno glacier', pt: 'Frente da geleira Perito Moreno' } },
  { n: 'Ciudad de Buenos Aires', p: 'Ciudad Autónoma de Buenos Aires', f: 'buenos-aires', alt: { es: 'El Obelisco de Buenos Aires al atardecer', en: 'Buenos Aires Obelisk at sunset', pt: 'O Obelisco de Buenos Aires ao entardecer' } },
  { n: 'Rosario', p: 'Santa Fe', c: 'Rosario', f: 'rosario', alt: { es: 'Monumento a la Bandera en Rosario', en: 'National Flag Memorial in Rosario', pt: 'Monumento à Bandeira em Rosário' } },
  { n: 'Mendoza', p: 'Mendoza' }, { n: 'Salta', p: 'Salta' },
  { n: 'Mar del Plata', p: 'Buenos Aires', c: 'Mar del Plata' }, { n: 'Sierras de Córdoba', p: 'Córdoba' },
]
// Destinos de Brasil (sin foto todavía)
const BRASIL = [
  { n: 'Balneário Camboriú', p: 'Santa Catarina', c: 'Balneário Camboriú' }, { n: 'Búzios', p: 'Rio de Janeiro', c: 'Armação dos Búzios' },
  { n: 'Gramado', p: 'Rio Grande do Sul', c: 'Gramado' }, { n: 'Salvador', p: 'Bahia', c: 'Salvador' },
]

export async function generateMetadata(): Promise<Metadata> {
  const { l, t } = await textos()
  const titulo = t({ es: 'RentalMundo · Alojamientos en Argentina y Brasil sin comisiones', en: 'RentalMundo · Places to stay in Argentina and Brazil, no booking fees', pt: 'RentalMundo · Hospedagens na Argentina e no Brasil sem comissões' })
  const descripcion = t({ es: 'Reservá directo con hoteles, cabañas y departamentos de Argentina y Brasil. Sin comisión por reserva: hablás con el alojamiento y le pagás a él.', en: 'Book directly with hotels, cabins and apartments in Argentina and Brazil. No booking commission: talk to your host and pay them directly.', pt: 'Reserve direto com hotéis, chalés e apartamentos na Argentina e no Brasil. Sem comissão por reserva: fale com a hospedagem e pague direto a ela.' })
  return { title: { absolute: titulo }, description: descripcion, alternates: alternos('/', l), openGraph: { title: titulo, description: descripcion, locale: LOCALE[l], url: '/', siteName: MARCA, type: 'website', images: [l === 'pt' ? { ...OG_IMAGEN, url: '/og-rentalmundo-br.jpg', alt: 'RentalMundo · Hospedagens na Argentina e no Brasil' } : OG_IMAGEN] } }
}

const escena = (bg: string, fg: string, ac: string) => ({ ['--bg-e' as string]: bg, ['--fg-e' as string]: fg, ['--ac-e' as string]: ac })

export default async function Inicio() {
  const sb = await supabaseServidor()
  const { l, t } = await textos()
  const [provincias, tipos, destacados, cambio] = await Promise.all([
    getProvincias(sb),
    getTipos(sb),
    sb.rpc('buscar_alojamientos', { p_limite: 8 }).then((r) => conMoneda(sb, (r.data ?? []) as Resultado[])),
    getCambio(sb),
  ])
  const idProv = (nombre: string) => provincias.find((p) => p.name === nombre)?.id
  // El argentino ve una playa de Brasil (la página no es solo de Argentina); el brasileño, las Cataratas del lado argentino
  const portada = l === 'es' ? 'rio' : 'iguazu'
  const enlaceDestino = (d: { p: string; c?: string }) => `/alojamientos?${new URLSearchParams({ ...(idProv(d.p) ? { provincia: String(idProv(d.p)) } : {}), ...(d.c ? { ciudad: d.c } : {}) })}`

  const datos = {
    '@context': 'https://schema.org',
    '@graph': [
      ORGANIZACION,
      { '@type': 'WebSite', '@id': `${SITIO}/#sitio`, url: SITIO, name: MARCA, inLanguage: ['es-AR', 'en', 'pt-BR'], publisher: { '@id': `${SITIO}/#organizacion` },
        potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITIO}/alojamientos?ciudad={ciudad}` }, 'query-input': 'required name=ciudad' } },
    ],
  }

  return (
    <>
      <JsonLd datos={datos} />
      <Escenas />
      <Encabezado flotante />
      <main id="contenido" tabIndex={-1}>
        <section className="portada" data-bg="#073B68" data-fg="#F5F9FC" aria-labelledby="t1">
          <picture>
            <source media="(max-width: 760px)" srcSet={`/destinos/${portada}-portada-movil.webp`} width={900} height={1200} />
            <img src={`/destinos/${portada}-portada.webp`} width={1920} height={1080} alt={portada === 'rio' ? 'Playa de Leblon con el morro Dois Irmãos, en Rio de Janeiro' : t({ es: 'Saltos de las Cataratas del Iguazú con un arcoíris entre la selva', en: 'Iguazú Falls with a rainbow over the jungle', pt: 'Cataratas do Iguaçu com um arco-íris sobre a mata, do lado argentino' })} fetchPriority="high" decoding="async" />
          </picture>
          <div className="portada-texto">
            <p className="portada-pre">{t({ es: 'Hoteles, cabañas y departamentos de Argentina y Brasil', en: 'Hotels, cabins and apartments in Argentina and Brazil', pt: 'Hotéis, chalés e apartamentos na Argentina e no Brasil' })}</p>
            <h1 id="t1">{t({ es: 'Reservá directo con quien te recibe.', en: 'Book directly with your host.', pt: 'Reserve direto com quem te recebe.' })}</h1>
            <p>{t({ es: 'Sin comisión por reserva. Hablás por WhatsApp con el alojamiento y le pagás a él.', en: 'No booking commission. Message your host on WhatsApp and pay them directly.', pt: 'Sem comissão por reserva. Fale pelo WhatsApp com a hospedagem e pague direto a ela.' })}</p>
          </div>
          <Buscador provincias={provincias} tipos={tipos} />
        </section>

        <div className="banda" style={{ paddingBlock: 24 }}><div className="ancho"><BuscarIA l={l} /></div></div>

        <section className="banda banda-e" id="por-que" data-bg="#F5F9FC" data-fg="#183247" style={escena('#F5F9FC', '#183247', '#0877B8')} aria-labelledby="tpq">
          <div className="ancho">
            <div className="cabeza"><div>
              <h2 id="tpq" className="titulo">{t({ es: '¿Por qué en RentalMundo puede salirte más barato?', en: 'Why can RentalMundo be cheaper?', pt: 'Por que no RentalMundo pode sair mais barato?' })}</h2>
              <p>{t({ es: 'Porque nadie se queda con una parte de tu reserva. Los alojamientos le pagan a RentalMundo un plan fijo por mes, no un porcentaje de lo que vos pagás.', en: 'Because nobody takes a cut of your booking. Hosts pay RentalMundo a fixed monthly plan, not a percentage of what you pay.', pt: 'Porque ninguém fica com uma parte da sua reserva. As hospedagens pagam ao RentalMundo um plano mensal fixo, não uma porcentagem do que você paga.' })}</p>
            </div></div>
            <div className="planes">
              <article className="tarjeta"><p className="titulo" style={{ margin: 0 }}>0%</p><h3 className="subtitulo">{t({ es: 'Sin comisión por reserva', en: 'No booking commission', pt: 'Sem comissão por reserva' })}</h3><p>{t({ es: 'El alojamiento cobra el 100% de lo que pagás. No tiene que inflar la tarifa para cubrir a un intermediario.', en: 'Your host receives 100% of what you pay. No need to inflate the rate to cover a middleman.', pt: 'A hospedagem recebe 100% do que você paga. Não precisa inflar a tarifa para cobrir um intermediário.' })}</p></article>
              <article className="tarjeta"><p className="titulo" style={{ margin: 0 }}>1 a 1</p><h3 className="subtitulo">{t({ es: 'Contacto directo', en: 'Direct contact', pt: 'Contato direto' })}</h3><p>{t({ es: 'Escribile por WhatsApp a quien te recibe: preguntás, consultás y acordás sin pasar por un call center.', en: 'Message your host on WhatsApp: ask, check and agree on details without any call center.', pt: 'Fale pelo WhatsApp com quem te recebe: pergunte, consulte e combine sem passar por call center.' })}</p></article>
              <article className="tarjeta"><p className="titulo" style={{ margin: 0 }}>2</p><h3 className="subtitulo">{t({ es: 'Argentina y Brasil', en: 'Argentina and Brazil', pt: 'Argentina e Brasil' })}</h3><p>{t({ es: 'Alojamientos de las 23 provincias, la Ciudad de Buenos Aires y los 27 estados de Brasil, de la cabaña rural al hotel boutique.', en: 'Places in all 23 provinces, Buenos Aires City and the 27 states of Brazil, from country cabins to boutique hotels.', pt: 'Hospedagens nas 23 províncias, na Cidade de Buenos Aires e nos 27 estados do Brasil, do chalé rural ao hotel boutique.' })}</p></article>
            </div>
          </div>
        </section>

        <section className="banda banda-e" id="destinos" data-bg="#FFFFFF" data-fg="#183247" style={escena('#FFFFFF', '#183247', '#0877B8')} aria-labelledby="t2">
          <div className="ancho" style={{ display: 'grid', gap: 24 }}>
            <div className="cabeza"><div>
              <h2 id="t2" className="titulo">{t({ es: 'Destinos para tu próximo viaje', en: 'Destinations for your next trip', pt: 'Destinos para a sua próxima viagem' })}</h2>
              <p>{t({ es: 'De la Patagonia a las playas de Brasil: elegí un destino y encontrá dónde dormir en cada parada.', en: 'From Patagonia to the beaches of Brazil: pick a destination and find a place for every stop.', pt: 'Da Patagônia às praias do Brasil: escolha um destino e encontre onde dormir em cada parada.' })}</p>
            </div><Link className="btn oscuro" href="/alojamientos">{t({ es: 'Ver todos', en: 'See all', pt: 'Ver todos' })}</Link></div>
            <ul className="destinos" aria-label={t({ es: 'Destinos populares', en: 'Popular destinations', pt: 'Destinos populares' })}>
              {DESTINOS.filter((d) => d.f).map((d) => (
                <li key={d.n} className={d.ancho ? 'ancho2' : undefined}><Link href={enlaceDestino(d)} className="destino">
                  <img src={`/destinos/${d.f}.webp`} alt={d.alt ? t(d.alt) : ''} loading="lazy" decoding="async" width={600} height={800} />
                  <span><strong>{d.n}</strong>{d.p}</span>
                </Link></li>
              ))}
            </ul>
            <div className="mas-destinos">
              <h3 className="subtitulo">{t({ es: 'Más en Argentina', en: 'More in Argentina', pt: 'Mais na Argentina' })}</h3>
              <ul>{DESTINOS.filter((d) => !d.f).map((d) => <li key={d.n}><Link className="btn linea chico" href={enlaceDestino(d)}>{d.n}</Link></li>)}</ul>
              <h3 className="subtitulo">{t({ es: 'En Brasil', en: 'In Brazil', pt: 'No Brasil' })}</h3>
              <ul>{BRASIL.map((d) => <li key={d.n}><Link className="btn linea chico" href={enlaceDestino(d)}>{d.n}</Link></li>)}</ul>
            </div>
          </div>
        </section>

        <section className="escena" id="categorias" data-bg="#FFFFFF" data-fg="#183247" style={escena('#FFFFFF', '#183247', '#FFCB8A')} aria-labelledby="t3">
          <div className="escenario">
            <p className="gigante" aria-hidden="true" style={{ ['--gs' as string]: 'clamp(4rem,15vw,15rem)' }} data-v="0.18">QUEDATE</p>
            <Cabana />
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

        <section className="banda banda-e" data-bg="#FFFFFF" data-fg="#183247" style={escena('#FFFFFF', '#183247', '#0877B8')} aria-labelledby="t4">
          <div className="ancho">
            <div className="cabeza"><div><h2 id="t4" className="titulo">{t({ es: 'Alojamientos en RentalMundo', en: 'Places on RentalMundo', pt: 'Hospedagens no RentalMundo' })}</h2><p>{t({ es: 'Los últimos alojamientos que se sumaron. Los destacados están marcados como tales.', en: 'The latest places to join. Featured ones are labeled.', pt: 'As últimas hospedagens que entraram. As em destaque estão marcadas.' })}</p></div>
              <Link className="btn oscuro" href="/alojamientos">{t({ es: 'Ver todos', en: 'See all', pt: 'Ver todas' })}</Link></div>
            {destacados.length ? (
              <div className="grilla">{destacados.map((a) => <TarjetaAlojamiento key={a.slug} a={a} l={l} cambio={cambio?.ars_per_usd} />)}</div>
            ) : (
              <div className="vacio"><h3 className="subtitulo">Estamos sumando los primeros alojamientos</h3><p>Muy pronto vas a encontrar acá hoteles, cabañas y departamentos de Argentina y Brasil. ¿Tenés uno? Podés ser de los primeros.</p><Link className="btn oscuro" href="/publicar-alojamiento">Sumá tu alojamiento</Link></div>
            )}
          </div>
        </section>

        <section className="banda banda-e" id="beneficios" data-bg="#073B68" data-fg="#F5F9FC" style={escena('#073B68', '#F5F9FC', '#FF8A00')} aria-labelledby="tben">
          <div className="ancho" style={{ display: 'grid', gap: 24 }}>
            <div className="cabeza"><div><h2 id="tben" className="titulo">{t({ es: 'Reservá como quieras. Con cuenta, pagás menos.', en: 'Book however you like. With an account, you pay less.', pt: 'Reserve como quiser. Com conta, você paga menos.' })}</h2>
              <p>{t({ es: 'Podés pedir tu reserva sin registrarte: alcanza con tu nombre, email y teléfono. Con tu cuenta RentalMundo gratis sumás beneficios.', en: 'You can request a booking without signing up: just your name, email and phone. A free RentalMundo account adds perks.', pt: 'Você pode pedir sua reserva sem se cadastrar: basta nome, e-mail e telefone. Com sua conta RentalMundo grátis, você ganha benefícios.' })}</p></div>
              <Link className="btn ambar" href="/registro">{t({ es: 'Crear mi cuenta gratis', en: 'Create my free account', pt: 'Criar minha conta grátis' })}</Link></div>
            <ul className="beneficios">
              <li><b>{t({ es: 'Descuentos exclusivos', en: 'Exclusive discounts', pt: 'Descontos exclusivos' })}</b>{t({ es: 'Muchos alojamientos le hacen un precio especial a quien reserva con cuenta RentalMundo. Buscá el sello en cada tarjeta.', en: 'Many hosts give a special price to guests booking with an RentalMundo account. Look for the badge on each card.', pt: 'Muitas hospedagens dão preço especial a quem reserva com conta RentalMundo. Procure o selo em cada card.' })}</li>
              <li><b>{t({ es: 'Todas tus reservas juntas', en: 'All your bookings in one place', pt: 'Todas as suas reservas juntas' })}</b>{t({ es: 'Seguí el estado de cada pedido y escribile al alojamiento desde un solo lugar.', en: 'Track every request and message your hosts from one place.', pt: 'Acompanhe cada pedido e fale com a hospedagem de um só lugar.' })}</li>
              <li><b>{t({ es: 'Opiniones verificadas', en: 'Verified reviews', pt: 'Avaliações verificadas' })}</b>{t({ es: 'Después de tu estadía contás cómo te fue. Solo opina quien se alojó de verdad.', en: 'After your stay, tell others how it went. Only real guests can review.', pt: 'Depois da estadia, conte como foi. Só avalia quem se hospedou de verdade.' })}</li>
              <li><b>{t({ es: 'Sin comisiones', en: 'No commissions', pt: 'Sem comissões' })}</b>{t({ es: 'Lo que pagás va completo al alojamiento: por eso en RentalMundo suele salir más barato.', en: 'Everything you pay goes to your host: that’s why RentalMundo is often cheaper.', pt: 'Tudo o que você paga vai para a hospedagem: por isso no RentalMundo costuma sair mais barato.' })}</li>
            </ul>
            <p className="chica" style={{ margin: 0 }}>{t({ es: '¿Reservaste sin cuenta?', en: 'Booked without an account?', pt: 'Reservou sem conta?' })} <Link href="/mi-reserva">{t({ es: 'Seguí tu reserva con el código', en: 'Track it with your code', pt: 'Acompanhe com o código' })}</Link>{t({ es: '. Si después creás tu cuenta con el mismo email, aparece sola.', en: '. If you later create an account with the same email, it shows up automatically.', pt: '. Se depois criar sua conta com o mesmo e-mail, ela aparece sozinha.' })}</p>
          </div>
        </section>

        <section className="banda banda-e" data-bg="#183247" data-fg="#F5F9FC" style={escena('#183247', '#F5F9FC', '#FF8A00')} aria-labelledby="t5">
          <div className="ancho cta-foto">
            <img src="/destinos/tango.webp" alt={t({ es: 'Pareja bailando tango en una plaza de Buenos Aires', en: 'Couple dancing tango in a Buenos Aires square', pt: 'Casal dançando tango numa praça de Buenos Aires' })} loading="lazy" decoding="async" width={600} height={900} />
            <div>
              <h2 id="t5" className="titulo">{t({ es: 'Tus reservas son tuyas. Tus ingresos también.', en: 'Your bookings are yours. So is your income.', pt: 'Suas reservas são suas. Sua renda também.' })}</h2>
              <p>{t({ es: 'Publicá tu alojamiento gratis. Si querés reservas online y gestor de reservas, los planes arrancan en $15.000 por mes, sin comisión. Probá el plan Reservá 30 días gratis.', en: 'List your place for free. For online bookings and a booking manager, plans start at ARS 15,000 a month, with no commission. Try the Reservá plan free for 30 days.', pt: 'Publique sua hospedagem grátis. Para reservas online e gestor de reservas, os planos começam em ARS 15.000 por mês, sem comissão. Teste o plano Reservá grátis por 30 dias.' })}</p>
              <Link className="btn ambar" href="/publicar-alojamiento" style={{ minHeight: 56, fontSize: 17 }}>{t({ es: 'Publicar mi alojamiento gratis', en: 'List my place for free', pt: 'Publicar minha hospedagem grátis' })}</Link>
            </div>
          </div>
        </section>
      </main>
      <Pie />
    </>
  )
}
