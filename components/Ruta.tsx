import Link from 'next/link'
import { textos } from '@/lib/idioma'
import RutaEfectos from './RutaEfectos'

/**
 * "La ruta": por qué RentalMundo puede salir más barato, contado como un viaje de sur a norte.
 * Cada parada es una postal (foto real del destino) que se da vuelta y muestra un beneficio.
 * Sin JavaScript o con movimiento reducido se ve como una lista de 5 postales quietas.
 */
type Txt = { es: string; en: string; pt: string }
type Parada = {
  gigante: string; lugar: string; foto: string; ancho: number; alto: number; alt: Txt
  bg: string; fg: string; ac: string
  titulo: Txt; texto: Txt; nota: Txt; estampilla: string
  enlace: { href: string; txt: Txt }
  flotan: [{ txt: Txt; clase: string }, { txt: Txt; clase: string }]
}

export default async function Ruta({ enlaces }: { enlaces: { chalten: string; bariloche: string; iguazu: string } }) {
  const { t } = await textos()
  const PARADAS: Parada[] = [
    {
      gigante: 'Chaltén', lugar: 'El Chaltén · Santa Cruz', foto: 'el-chalten', ancho: 600, alto: 900,
      alt: { es: 'Ruta recta hacia el cerro Fitz Roy', en: 'Straight road towards Mount Fitz Roy', pt: 'Estrada reta rumo ao monte Fitz Roy' },
      bg: '#EEF6FB', fg: '#073B68', ac: '#0877B8',
      titulo: { es: '0% de comisión', en: '0% commission', pt: '0% de comissão' },
      texto: { es: 'El alojamiento cobra el 100% de lo que pagás. No tiene que inflar la tarifa para cubrir a un intermediario.', en: 'Your host receives 100% of what you pay. No need to inflate the rate to cover a middleman.', pt: 'A hospedagem recebe 100% do que você paga. Não precisa inflar a tarifa para cobrir um intermediário.' },
      nota: { es: 'Lo que pagás llega completo a quien te recibe.', en: 'What you pay goes in full to your host.', pt: 'O que você paga chega inteiro a quem te recebe.' },
      estampilla: '0%',
      enlace: { href: enlaces.chalten, txt: { es: 'Alojamientos en El Chaltén', en: 'Places to stay in El Chaltén', pt: 'Hospedagens em El Chaltén' } },
      flotan: [
        { txt: { es: 'Sin comisión', en: 'No commission', pt: 'Sem comissão' }, clase: 'etiqueta' },
        { txt: { es: '100% para el alojamiento', en: '100% to your host', pt: '100% para a hospedagem' }, clase: 'ticket' },
      ],
    },
    {
      gigante: 'Bariloche', lugar: 'Bariloche · Río Negro', foto: 'bariloche', ancho: 720, alto: 900,
      alt: { es: 'Cerro nevado sobre un lago en Bariloche', en: 'Snowy peak over a lake in Bariloche', pt: 'Montanha nevada sobre um lago em Bariloche' },
      bg: '#073B68', fg: '#F5F9FC', ac: '#39A8E0',
      titulo: { es: 'Hablás 1 a 1', en: 'Talk one to one', pt: 'Fale 1 a 1' },
      texto: { es: 'Escribile por WhatsApp a quien te recibe: preguntás, consultás y acordás sin pasar por un call center.', en: 'Message your host on WhatsApp: ask, check and agree on details without any call center.', pt: 'Fale pelo WhatsApp com quem te recebe: pergunte, consulte e combine sem passar por call center.' },
      nota: { es: 'Preguntá lo que quieras: te contesta quien te recibe.', en: 'Ask anything: your host answers.', pt: 'Pergunte o que quiser: quem responde é quem te recebe.' },
      estampilla: '1:1',
      enlace: { href: enlaces.bariloche, txt: { es: 'Alojamientos en Bariloche', en: 'Places to stay in Bariloche', pt: 'Hospedagens em Bariloche' } },
      flotan: [
        { txt: { es: '¿Tienen lugar para el finde largo?', en: 'Any room for the long weekend?', pt: 'Tem vaga para o feriadão?' }, clase: 'globo' },
        { txt: { es: '¡Sí! Te paso fotos de la cabaña', en: 'Yes! Here are photos of the cabin', pt: 'Sim! Te mando fotos do chalé' }, clase: 'globo resp' },
      ],
    },
    {
      gigante: 'Iguazú', lugar: 'Puerto Iguazú · Misiones', foto: 'iguazu-portada-movil', ancho: 900, alto: 1200,
      alt: { es: 'Saltos de las Cataratas del Iguazú con un arcoíris', en: 'Iguazú Falls with a rainbow', pt: 'Cataratas do Iguaçu com um arco-íris' },
      bg: '#103A2E', fg: '#F5F9FC', ac: '#7FD1A6',
      titulo: { es: 'Argentina y Brasil', en: 'Argentina and Brazil', pt: 'Argentina e Brasil' },
      texto: { es: 'Alojamientos de las 23 provincias, la Ciudad de Buenos Aires y los 27 estados de Brasil, de la cabaña rural al hotel boutique.', en: 'Places in all 23 provinces, Buenos Aires City and the 27 states of Brazil, from country cabins to boutique hotels.', pt: 'Hospedagens nas 23 províncias, na Cidade de Buenos Aires e nos 27 estados do Brasil, do chalé rural ao hotel boutique.' },
      nota: { es: 'Selva, mar o montaña: elegí cómo querés quedarte.', en: 'Jungle, sea or mountains: choose how you stay.', pt: 'Mata, mar ou montanha: escolha como se hospedar.' },
      estampilla: 'AR·BR',
      enlace: { href: enlaces.iguazu, txt: { es: 'Alojamientos en Puerto Iguazú', en: 'Places to stay in Puerto Iguazú', pt: 'Hospedagens em Puerto Iguazú' } },
      flotan: [
        { txt: { es: 'Lodge en la selva', en: 'Jungle lodge', pt: 'Lodge na mata' }, clase: 'chip' },
        { txt: { es: 'Cabaña · Glamping · Hotel', en: 'Cabin · Glamping · Hotel', pt: 'Chalé · Glamping · Hotel' }, clase: 'chip claro' },
      ],
    },
    {
      gigante: 'Floripa', lugar: 'Florianópolis · Santa Catarina', foto: 'florianopolis', ancho: 600, alto: 900,
      alt: { es: 'Playa con rocas y morro verde en Florianópolis', en: 'Beach with rocks and a green hill in Florianópolis', pt: 'Praia com pedras e morro verde em Florianópolis' },
      bg: '#0877B8', fg: '#FFFFFF', ac: '#FFF3E3',
      titulo: { es: 'Con cuenta, pagás menos', en: 'With an account, you pay less', pt: 'Com conta, você paga menos' },
      texto: { es: 'Muchos alojamientos le hacen un precio especial a quien reserva con cuenta RentalMundo. Crearla es gratis y tus reservas quedan todas juntas.', en: 'Many hosts give a special price to guests booking with a RentalMundo account. It’s free, and all your bookings stay in one place.', pt: 'Muitas hospedagens dão preço especial a quem reserva com conta RentalMundo. É grátis, e suas reservas ficam todas juntas.' },
      nota: { es: 'Buscá el sello de descuento en cada tarjeta.', en: 'Look for the discount badge on each card.', pt: 'Procure o selo de desconto em cada card.' },
      estampilla: '−$',
      enlace: { href: '/registro', txt: { es: 'Crear mi cuenta gratis', en: 'Create my free account', pt: 'Criar minha conta grátis' } },
      flotan: [
        { txt: { es: 'Tu reserva', en: 'Your booking', pt: 'Sua reserva' }, clase: 'llave' },
        { txt: { es: 'Precio especial con cuenta', en: 'Special price with an account', pt: 'Preço especial com conta' }, clase: 'sello' },
      ],
    },
    {
      gigante: 'Rio', lugar: 'Rio de Janeiro · RJ', foto: 'rio-de-janeiro', ancho: 675, alto: 900,
      alt: { es: 'Playa de Ipanema con sombrillas y el morro Dois Irmãos', en: 'Ipanema beach with umbrellas and Dois Irmãos hill', pt: 'Praia de Ipanema com guarda-sóis e o morro Dois Irmãos' },
      bg: '#FFF3E3', fg: '#073B68', ac: '#FF8A00',
      titulo: { es: '¿Tenés un alojamiento?', en: 'Do you have a place?', pt: 'Tem uma hospedagem?' },
      texto: { es: 'Publicalo gratis. Si querés reservas online y gestor de reservas, los planes arrancan en $15.000 por mes, sin comisión.', en: 'List it for free. For online bookings and a booking manager, plans start at ARS 15,000 a month, with no commission.', pt: 'Publique grátis. Para reservas online e gestor de reservas, os planos começam em ARS 15.000 por mês, sem comissão.' },
      nota: { es: 'Tus reservas son tuyas. Tus ingresos también.', en: 'Your bookings are yours. So is your income.', pt: 'Suas reservas são suas. Sua renda também.' },
      estampilla: '$0',
      enlace: { href: '/publicar-alojamiento', txt: { es: 'Publicar mi alojamiento gratis', en: 'List my place for free', pt: 'Publicar minha hospedagem grátis' } },
      flotan: [
        { txt: { es: 'Publicá gratis', en: 'List for free', pt: 'Publique grátis' }, clase: 'etiqueta' },
        { txt: { es: 'Plan Reservá: 30 días gratis', en: 'Reservá plan: 30 days free', pt: 'Plano Reservá: 30 dias grátis' }, clase: 'ticket' },
      ],
    },
  ]
  const N = PARADAS.length

  return (
    <section className="ruta" id="por-que" aria-labelledby="tpq" style={{ ['--n-paradas' as string]: N }}>
      <div className="ruta-escenario">
        <div className="ruta-cabeza">
          <h2 id="tpq">{t({ es: '¿Por qué en RentalMundo puede salirte más barato?', en: 'Why can RentalMundo be cheaper?', pt: 'Por que no RentalMundo pode sair mais barato?' })}</h2>
          <p>{t({ es: 'Porque nadie se queda con una parte de tu reserva. Los alojamientos le pagan a RentalMundo un plan fijo por mes, no un porcentaje de lo que vos pagás.', en: 'Because nobody takes a cut of your booking. Hosts pay RentalMundo a fixed monthly plan, not a percentage of what you pay.', pt: 'Porque ninguém fica com uma parte da sua reserva. As hospedagens pagam ao RentalMundo um plano mensal fixo, não uma porcentagem do que você paga.' })}</p>
        </div>

        {/* La ruta dibujada de sur a norte; el pin avanza con el scroll */}
        <svg className="ruta-linea" viewBox="0 0 80 600" aria-hidden="true" preserveAspectRatio="none">
          <path className="ruta-fondo" d="M40 590 C 70 520, 10 470, 40 400 S 72 280, 38 210 S 8 90, 42 10" />
          <path className="ruta-trazo" pathLength={1} d="M40 590 C 70 520, 10 470, 40 400 S 72 280, 38 210 S 8 90, 42 10" />
          <circle className="ruta-pin" cx="40" cy="590" r="7" />
        </svg>
        <ol className="ruta-puntos" aria-label={t({ es: 'Paradas', en: 'Stops', pt: 'Paradas' })}>
          {PARADAS.map((p, i) => (
            <li key={p.foto}><button type="button" data-ir={i}><span>{p.gigante}</span></button></li>
          ))}
        </ol>

        <ol className="ruta-paradas">
          {PARADAS.map((p, i) => (
            <li key={p.foto} className={`parada${i === 0 ? ' on' : ''}`} data-i={i} data-bg={p.bg} data-fg={p.fg} data-ac={p.ac}
              style={{ ['--p-bg' as string]: p.bg, ['--p-fg' as string]: p.fg, ['--p-ac' as string]: p.ac }}>
              <p className="parada-gigante" aria-hidden="true" style={{ ['--letras' as string]: [...p.gigante].length }}>{p.gigante}</p>

              <div className="postal">
                <div className="postal-giro">
                  <figure className="postal-cara postal-frente">
                    <img src={`/destinos/${p.foto}.webp`} alt={t(p.alt)} width={p.ancho} height={p.alto} loading="lazy" decoding="async" />
                    <figcaption>{p.lugar}</figcaption>
                  </figure>
                  <div className="postal-cara postal-dorso" aria-hidden="true">
                    <span className="postal-estampilla">{p.estampilla}</span>
                    <p className="postal-nota">{t(p.nota)}</p>
                    <span className="postal-firma">— RentalMundo</span>
                    <span className="postal-para">{t({ es: 'Para: vos, que viajás', en: 'To: you, the traveler', pt: 'Para: você, que viaja' })}</span>
                  </div>
                </div>
              </div>

              {p.flotan.map((f, k) => (
                <span key={k} className={`flota f${k + 1} ${f.clase}`} aria-hidden="true">{t(f.txt)}</span>
              ))}

              <div className="parada-texto">
                <p className="parada-pre">{t({ es: 'Parada', en: 'Stop', pt: 'Parada' })} {i + 1} · {p.lugar}</p>
                <h3>{t(p.titulo)}</h3>
                <p>{t(p.texto)}</p>
                <Link className="btn ambar" href={p.enlace.href}>{t(p.enlace.txt)}</Link>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <RutaEfectos />
    </section>
  )
}
