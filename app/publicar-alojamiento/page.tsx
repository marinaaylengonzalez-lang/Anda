import type { Metadata } from 'next'
import Link from 'next/link'
import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'
import Escenas from '@/components/Escenas'
import Planes from '@/components/Planes'
import Calculadora from '@/components/Calculadora'
import { supabaseServidor } from '@/lib/supabase'
import { getCambio, getPlanes, planQueIncluye, precioArs } from '@/lib/datos'
import { ars } from '@/lib/formato'
import { textos } from '@/lib/idioma'
import type { Txt } from '@/lib/idioma-textos'
import JsonLd from '@/components/JsonLd'
import { alternos, LOCALE, MARCA, OG_IMAGEN } from '@/lib/seo'

const TITULO: Txt = { es: 'Publicá tu alojamiento sin comisiones', pt: 'Anuncie sua hospedagem sem comissões', en: 'List your property with no commissions' }
const DESCRIPCION: Txt = {
  es: 'Sumá tu hotel, cabaña o departamento a RentalMundo. Plan mensual fijo, cero comisiones por reserva. Empezás gratis.',
  pt: 'Coloque seu hotel, chalé ou apartamento no RentalMundo. Plano mensal fixo, zero comissão por reserva. Comece grátis.',
  en: 'Add your hotel, cabin or apartment to RentalMundo. Fixed monthly plan, zero booking commission. Start free.',
}

export async function generateMetadata(): Promise<Metadata> {
  const { l, t } = await textos()
  return {
    title: t(TITULO), description: t(DESCRIPCION), alternates: alternos('/publicar-alojamiento', l),
    openGraph: { title: `${t(TITULO)} · ${MARCA}`, description: t(DESCRIPCION), url: '/publicar-alojamiento', type: 'website', siteName: MARCA, locale: LOCALE[l], images: [OG_IMAGEN] },
  }
}

const HERRAMIENTAS: { n: Txt; f: string; p: Txt; e: Txt }[] = [
  { n: { es: 'Botón de WhatsApp directo', pt: 'Botão de WhatsApp direto', en: 'Direct WhatsApp button' }, f: 'whatsapp', p: { es: 'El viajero toca un botón y te llega un WhatsApp con el nombre de tu alojamiento, las fechas y la cantidad de personas ya escritos.', pt: 'O viajante toca um botão e você recebe um WhatsApp com o nome da sua hospedagem, as datas e a quantidade de pessoas já escritos.', en: 'The traveler taps a button and you get a WhatsApp message with your property name, dates and number of guests already filled in.' }, e: { es: 'Respondés desde tu celular como siempre.', pt: 'Você responde do celular como sempre.', en: 'You reply from your phone as usual.' } },
  { n: { es: 'Tus fotos', pt: 'Suas fotos', en: 'Your photos' }, f: 'fotos', p: { es: 'Subís las fotos de tu alojamiento desde el celular y elegís cuál va de portada.', pt: 'Você sobe as fotos da sua hospedagem pelo celular e escolhe a capa.', en: 'Upload photos of your property from your phone and pick the cover.' }, e: { es: 'Una ficha con fotos reales recibe muchas más consultas.', pt: 'Uma ficha com fotos reais recebe muito mais contatos.', en: 'A listing with real photos gets far more inquiries.' } },
  { n: { es: 'Gestor de reservas y calendario', pt: 'Gestor de reservas e calendário', en: 'Booking manager and calendar' }, f: 'reservas', p: { es: 'Todas tus reservas en un solo calendario, entren por RentalMundo, por WhatsApp o por teléfono. El sistema no te deja vender dos veces la misma habitación.', pt: 'Todas as suas reservas em um só calendário, venham pelo RentalMundo, pelo WhatsApp ou por telefone. O sistema não deixa vender duas vezes o mesmo quarto.', en: 'All your bookings in one calendar, whether they come from RentalMundo, WhatsApp or the phone. The system won’t let you sell the same room twice.' }, e: { es: 'Chau cuaderno y planilla: ves qué está libre, quién llega mañana y quién debe saldo.', pt: 'Adeus caderno e planilha: você vê o que está livre, quem chega amanhã e quem deve saldo.', en: 'No more notebooks or spreadsheets: see what’s free, who arrives tomorrow and who still owes.' } },
  { n: { es: 'Solicitudes de reserva online', pt: 'Solicitações de reserva online', en: 'Online booking requests' }, f: 'reservas_online', p: { es: 'El viajero elige habitación y fechas desde tu ficha y vos confirmás con un toque.', pt: 'O viajante escolhe quarto e datas na sua ficha e você confirma com um toque.', en: 'Travelers choose a room and dates on your listing and you confirm with one tap.' }, e: { es: 'Te llega solo lo que está disponible.', pt: 'Só chega o que está disponível.', en: 'You only get requests for what’s available.' } },
  { n: { es: 'Opiniones de huéspedes', pt: 'Avaliações de hóspedes', en: 'Guest reviews' }, f: 'responder_resenas', p: { es: 'Solo opina quien se alojó de verdad, después de su estadía. Vos respondés cada opinión desde tu panel.', pt: 'Só avalia quem realmente se hospedou, depois da estadia. Você responde cada avaliação pelo painel.', en: 'Only real guests can review, after their stay. You reply to each review from your dashboard.' }, e: { es: 'Tu respuesta queda publicada debajo, a la vista de los próximos viajeros.', pt: 'Sua resposta fica publicada embaixo, à vista dos próximos viajantes.', en: 'Your reply is published below it for future travelers to see.' } },
  { n: { es: 'Visibilidad que crece con tu plan', pt: 'Visibilidade que cresce com seu plano', en: 'Visibility that grows with your plan' }, f: 'verificado', p: { es: 'Cada plan te sube un escalón en los resultados. Con Conectá sumás la insignia Verificado y con Gestioná el sello Destacado, arriba de todo en tu ciudad.', pt: 'Cada plano sobe um degrau nos resultados. Com o Conectá você ganha o selo Verificado e com o Gestioná o selo Destaque, no topo da sua cidade.', en: 'Each plan moves you up in results. Conectá adds the Verified badge and Gestioná the Featured label, at the top of your town.' }, e: { es: 'Ofrecer el descuento RentalMundo te sube un escalón más, en cualquier plan con reservas.', pt: 'Oferecer o desconto RentalMundo sobe mais um degrau, em qualquer plano com reservas.', en: 'Offering the RentalMundo discount moves you up one more step on any plan with bookings.' } },
  { n: { es: 'Estadísticas de tu ficha', pt: 'Estatísticas da sua ficha', en: 'Listing statistics' }, f: 'estadisticas_basicas', p: { es: 'Cuántos viajeros visitan tu ficha, cuántos te escriben por WhatsApp, cuántos entran a tu web y en qué lugar aparecés en tu ciudad.', pt: 'Quantos viajantes visitam sua ficha, quantos escrevem pelo WhatsApp, quantos entram no seu site e em que posição você aparece na cidade.', en: 'How many travelers visit your listing, message you on WhatsApp, open your website and where you rank in town.' }, e: { es: 'Sabés si tus fotos y tu precio están funcionando.', pt: 'Você sabe se suas fotos e seu preço estão funcionando.', en: 'You’ll know if your photos and price are working.' } },
  { n: { es: 'Seña con tu Mercado Pago', pt: 'Sinal com seu Mercado Pago', en: 'Deposits with your Mercado Pago' }, f: 'cobro_mp', p: { es: 'Aceptás la solicitud y el viajero paga la seña online. La plata entra directo en tu cuenta de Mercado Pago y la reserva se marca sola.', pt: 'Você aceita a solicitação e o viajante paga o sinal online. O dinheiro entra direto na sua conta do Mercado Pago e a reserva é marcada sozinha.', en: 'Accept the request and the traveler pays the deposit online. The money goes straight to your Mercado Pago account and the booking updates itself.' }, e: { es: 'Sin comprobantes por WhatsApp ni comisiones nuestras.', pt: 'Sem comprovantes pelo WhatsApp nem comissões nossas.', en: 'No receipts over WhatsApp and no commission from us.' } },
  { n: { es: 'Videos tipo reel', pt: 'Vídeos tipo reel', en: 'Reel-style videos' }, f: 'videos', p: { es: 'Videos verticales en tu ficha, como los de Instagram: la pileta, el desayuno, la vista al despertar. El viajero los mira antes de reservar.', pt: 'Vídeos verticais na sua ficha, como os do Instagram: a piscina, o café da manhã, a vista ao acordar. O viajante assiste antes de reservar.', en: 'Vertical videos on your listing, like on Instagram: the pool, breakfast, the morning view. Travelers watch them before booking.' }, e: { es: 'Muy pocos alojamientos los tienen, y se nota.', pt: 'Pouquíssimas hospedagens têm, e faz diferença.', en: 'Very few properties have them, and it shows.' } },
  { n: { es: 'Publicidad en nuestras redes', pt: 'Publicidade nas nossas redes', en: 'Ads on our social media' }, f: 'publicidad_redes', p: { es: 'Tu alojamiento sale en las campañas que RentalMundo pauta en Instagram y Facebook, con tus fotos y videos y un enlace directo a tu ficha.', pt: 'Sua hospedagem aparece nas campanhas que o RentalMundo faz no Instagram e no Facebook, com suas fotos e vídeos e um link direto para sua ficha.', en: 'Your property appears in RentalMundo’s Instagram and Facebook campaigns, with your photos and videos and a direct link to your listing.' }, e: { es: 'Es publicidad que no tenés que pagar aparte.', pt: 'É publicidade que você não paga à parte.', en: 'It’s advertising you don’t pay extra for.' } },
  { n: { es: 'Ficha de huéspedes', pt: 'Ficha de hóspedes', en: 'Guest records' }, f: 'crm', p: { es: 'Cada huésped una sola vez, con todas sus estadías, noches, cuánto gastó y si ya tiene otra reserva.', pt: 'Cada hóspede uma só vez, com todas as estadias, noites, quanto gastou e se já tem outra reserva.', en: 'Each guest once, with all their stays, nights, spend and any upcoming booking.' }, e: { es: 'Sabés quién vuelve y le escribís por WhatsApp con un toque.', pt: 'Você sabe quem volta e escreve pelo WhatsApp com um toque.', en: 'See who comes back and message them on WhatsApp with one tap.' } },
  { n: { es: 'Ocupación e ingresos', pt: 'Ocupação e receitas', en: 'Occupancy and revenue' }, f: 'reportes_ocupacion', p: { es: 'Qué porcentaje vendiste, tarifa promedio por noche, cuánto te deja cada tipo de habitación, de dónde vienen tus reservas y cuánto tenés vendido para el próximo mes.', pt: 'Que porcentagem você vendeu, diária média, quanto rende cada tipo de quarto, de onde vêm suas reservas e quanto já tem vendido para o próximo mês.', en: 'How much you sold, average nightly rate, what each room type earns, where bookings come from and what’s sold for next month.' }, e: { es: 'Los números de tu negocio sin armar una planilla.', pt: 'Os números do seu negócio sem montar planilha.', en: 'Your business numbers without building a spreadsheet.' } },
  { n: { es: 'Mensajes listos por WhatsApp', pt: 'Mensagens prontas pelo WhatsApp', en: 'Ready-made WhatsApp messages' }, f: 'mensajes', p: { es: 'Recordatorio de llegada con horario y dirección, pedido de opinión al irse e invitación a volver, escritos con los datos de cada reserva.', pt: 'Lembrete de chegada com horário e endereço, pedido de avaliação na saída e convite para voltar, escritos com os dados de cada reserva.', en: 'Arrival reminder with time and address, review request at checkout and an invitation to return, written with each booking’s details.' }, e: { es: 'Un toque y sale desde tu WhatsApp.', pt: 'Um toque e sai pelo seu WhatsApp.', en: 'One tap and it goes out from your WhatsApp.' } },
  { n: { es: 'Conexión con Booking, Airbnb y otros', pt: 'Conexão com Booking, Airbnb e outros', en: 'Connect Booking, Airbnb and more' }, f: 'canales', p: { es: 'Un solo calendario para todos tus canales: lo que se reserva en Booking o Airbnb se bloquea en RentalMundo y lo que se reserva en RentalMundo se bloquea allá.', pt: 'Um só calendário para todos os canais: o que é reservado no Booking ou Airbnb é bloqueado no RentalMundo, e vice-versa.', en: 'One calendar for all your channels: what’s booked on Booking or Airbnb is blocked on RentalMundo, and the other way around.' }, e: { es: 'Te olvidás de las dobles ventas y de actualizar cada calendario a mano.', pt: 'Chega de vender duas vezes e de atualizar cada calendário à mão.', en: 'No more double bookings or updating each calendar by hand.' } },
  { n: { es: 'Tarifas, temporadas y promociones', pt: 'Tarifas, temporadas e promoções', en: 'Rates, seasons and promotions' }, f: 'tarifas', p: { es: 'Tarifas no reembolsables o con desayuno, precios de temporada, estadía mínima, descuentos por estadía larga, reserva anticipada y último minuto, y el descuento RentalMundo que te hace aparecer antes.', pt: 'Tarifas não reembolsáveis ou com café da manhã, preços de temporada, estadia mínima, descontos por estadia longa, reserva antecipada e última hora, e o desconto RentalMundo que te faz aparecer antes.', en: 'Non-refundable or breakfast rates, seasonal prices, minimum stay, long-stay, early-bird and last-minute discounts, plus the RentalMundo discount that moves you up.' }, e: { es: 'Las mismas herramientas de precios que usás en Booking, sin pagar comisión.', pt: 'As mesmas ferramentas de preço do Booking, sem pagar comissão.', en: 'The same pricing tools you use on Booking, without paying commission.' } },
  { n: { es: 'Varios alojamientos', pt: 'Várias hospedagens', en: 'Multiple properties' }, f: 'multi', p: { es: 'Hasta 10 alojamientos con distinta dirección, cada uno con su ficha, y pasás de uno a otro desde el mismo panel.', pt: 'Até 10 hospedagens com endereços diferentes, cada uma com sua ficha, e você alterna entre elas no mesmo painel.', en: 'Up to 10 properties at different addresses, each with its own listing, managed from one dashboard.' }, e: { es: 'Te sale menos que pagar un plan por cada uno, y aparecés primero en los resultados.', pt: 'Sai mais barato que pagar um plano para cada uma, e você aparece primeiro nos resultados.', en: 'It costs less than a plan for each one, and you show up first in results.' } },
]

const escena = (bg: string, fg: string, ac: string) => ({ ['--bg-e' as string]: bg, ['--fg-e' as string]: fg, ['--ac-e' as string]: ac })

export default async function PublicarAlojamiento() {
  const sb = await supabaseServidor()
  const [planes, cambio, { l, t }] = await Promise.all([getPlanes(sb), getCambio(sb), textos()])
  const pagos = planes.filter((p) => precioArs(p, cambio) > 0)
  const base = planQueIncluye(planes, 'reservas')
  const reservaNombre = base?.name ?? 'Reservá'
  const porMes = t({ es: 'por mes', pt: 'por mês', en: 'per month' })
  // Preguntas frecuentes: se muestran en la página y van como FAQPage para buscadores y asistentes de IA
  const listaPlanes = planes.map((p) => `${p.name} ${precioArs(p, cambio) > 0 ? `${ars(precioArs(p, cambio))} ${porMes}` : t({ es: 'gratis', pt: 'grátis', en: 'free' })}`).join(', ')
  const faq: [string, string][] = [
    [t({ es: '¿RentalMundo cobra comisión por reserva?', pt: 'O RentalMundo cobra comissão por reserva?', en: 'Does RentalMundo charge a booking commission?' }),
      t({ es: 'No. RentalMundo no cobra comisión por reserva en ningún plan. El alojamiento paga un plan mensual fijo en pesos y se queda con el 100% de lo que paga el huésped.', pt: 'Não. O RentalMundo não cobra comissão por reserva em nenhum plano. A hospedagem paga um plano mensal fixo e fica com 100% do que o hóspede paga.', en: 'No. RentalMundo charges no booking commission on any plan. The property pays a fixed monthly plan and keeps 100% of what the guest pays.' })],
    [t({ es: '¿Cuánto cuesta publicar mi alojamiento?', pt: 'Quanto custa anunciar minha hospedagem?', en: 'How much does it cost to list my property?' }),
      t({ es: `Hay un plan gratis para siempre y planes pagos con más herramientas y más visibilidad: ${listaPlanes}. Cambiás o cancelás cuando quieras.`, pt: `Há um plano grátis para sempre e planos pagos com mais ferramentas e visibilidade: ${listaPlanes} (valores em pesos argentinos). Você muda ou cancela quando quiser.`, en: `There’s a free-forever plan and paid plans with more tools and visibility: ${listaPlanes} (prices in Argentine pesos). Change or cancel anytime.` })],
    [t({ es: '¿Se conecta con Booking y Airbnb?', pt: 'Conecta com Booking e Airbnb?', en: 'Does it connect with Booking and Airbnb?' }),
      t({ es: `Sí, desde el plan ${reservaNombre}. Cada habitación o cabaña tiene un enlace de calendario (iCal) que pegás en Booking, Airbnb o Expedia, y pegás el de ellos en RentalMundo: lo que se reserva en un lado se bloquea en el otro.`, pt: `Sim, a partir do plano ${reservaNombre}. Cada quarto ou chalé tem um link de calendário (iCal) que você cola no Booking, Airbnb ou Expedia, e cola o deles no RentalMundo: o que é reservado de um lado é bloqueado no outro.`, en: `Yes, from the ${reservaNombre} plan. Each room or cabin has a calendar link (iCal) you paste into Booking, Airbnb or Expedia, and you paste theirs into RentalMundo: what’s booked on one side is blocked on the other.` })],
    [t({ es: '¿Cómo me pagan los huéspedes?', pt: 'Como os hóspedes me pagam?', en: 'How do guests pay me?' }),
      t({ es: 'El huésped le paga directo al alojamiento, por el medio que acuerden (transferencia, efectivo, tarjeta). RentalMundo no cobra ni retiene el dinero de las reservas.', pt: 'O hóspede paga direto à hospedagem, pelo meio que combinarem (transferência, dinheiro, cartão). O RentalMundo não cobra nem retém o dinheiro das reservas.', en: 'Guests pay the property directly, by whatever method you agree on (transfer, cash, card). RentalMundo never collects or holds booking money.' })],
    [t({ es: '¿Quién hace la factura?', pt: 'Quem emite a nota fiscal?', en: 'Who issues the invoice?' }),
      t({ es: 'La factura la emite el alojamiento. Cada reserva muestra el desglose del alojamiento, la limpieza y el IVA, según si tus precios incluyen IVA, lo suman aparte o no aplica.', pt: 'Quem emite é a hospedagem. Cada reserva mostra o detalhamento da diária, da limpeza e dos impostos, conforme seus preços.', en: 'The property issues the invoice. Each booking shows the breakdown of lodging, cleaning and taxes according to your pricing.' })],
    [t({ es: '¿Puedo manejar todo desde el celular?', pt: 'Posso gerenciar tudo pelo celular?', en: 'Can I manage everything from my phone?' }),
      t({ es: 'Sí. El panel funciona en el celular y se puede instalar como app: ves quién entra y sale hoy, cargás reservas en dos pasos y manejás el calendario con el dedo.', pt: 'Sim. O painel funciona no celular e pode ser instalado como app: você vê quem entra e sai hoje, lança reservas em dois passos e mexe no calendário com o dedo. Também está em português.', en: 'Yes. The dashboard works on your phone and installs like an app: see today’s arrivals and departures, add bookings in two steps and manage the calendar by touch.' })],
    [t({ es: '¿Puedo probarlo antes de pagar?', pt: 'Posso testar antes de pagar?', en: 'Can I try it before paying?' }),
      t({ es: `Sí. Empezás gratis y podés probar el plan ${reservaNombre} 30 días sin costo.`, pt: `Sim. Você começa grátis e testa o plano ${reservaNombre} por 30 dias sem custo.`, en: `Yes. You start free and can try the ${reservaNombre} plan for 30 days at no cost.` })],
  ]

  return (
    <>
      <Escenas />
      <Encabezado flotante />
      <main id="contenido" tabIndex={-1}>
        <section className="escena" data-bg="#073B68" data-fg="#F5F9FC" style={escena('#073B68', '#F5F9FC', '#105A99')} aria-labelledby="t1">
          <div className="escenario">
            <p className="gigante" aria-hidden="true" style={{ ['--gs' as string]: 'clamp(8rem,34vw,30rem)' }} data-v="0.18">0%</p>
            <div className="objeto tarjeta" style={{ ['--ow' as string]: '440px', width: 'min(90vw,440px)', background: 'var(--gris)', boxShadow: '0 40px 70px rgba(0,0,0,.45)' }}>
              <h2 style={{ fontSize: 17 }}>{t({ es: 'Un mes con 20 reservas', pt: 'Um mês com 20 reservas', en: 'A month with 20 bookings' })}</h2>
              <p className="chica" style={{ margin: '4px 0 14px' }}>{t({ es: 'Ejemplo ilustrativo con $5.000.000 de facturación', pt: 'Exemplo ilustrativo com $5.000.000 (pesos argentinos) de faturamento', en: 'Illustrative example with ARS 5,000,000 in revenue' })}</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div style={{ background: '#F3E2DC', borderRadius: 12, padding: 14 }}><small style={{ fontWeight: 600 }}>{t({ es: 'Comisión del 15%', pt: 'Comissão de 15%', en: '15% commission' })}</small><strong style={{ display: 'block', fontSize: 'clamp(21px,5.6vw,30px)', fontWeight: 900, whiteSpace: 'nowrap' }}>$750.000</strong></div>
                <div style={{ background: '#E3F1FA', borderRadius: 12, padding: 14 }}><small style={{ fontWeight: 600 }}>{t({ es: `RentalMundo, plan ${reservaNombre}`, pt: `RentalMundo, plano ${reservaNombre}`, en: `RentalMundo, ${reservaNombre} plan` })}</small><strong style={{ display: 'block', fontSize: 'clamp(21px,5.6vw,30px)', fontWeight: 900, whiteSpace: 'nowrap' }}>{base ? ars(precioArs(base, cambio)) : ''}</strong></div>
              </div>
              <p style={{ display: 'flex', justifyContent: 'space-between', margin: '12px 0 0' }}><span>{t({ es: 'Comisión de RentalMundo por esas 20 reservas', pt: 'Comissão do RentalMundo por essas 20 reservas', en: 'RentalMundo commission on those 20 bookings' })}</span><b style={{ color: 'var(--exito)' }}>$0</b></p>
            </div>
          </div>
          <div className="info">
            <div>
              <h1 id="t1" className="titulo">{t({ es: 'Tus reservas son tuyas. Tus ingresos también.', pt: 'Suas reservas são suas. Sua receita também.', en: 'Your bookings are yours. So is your revenue.' })}</h1>
              <p>{t({ es: 'Las grandes plataformas se quedan con alrededor del 15% de cada reserva. En RentalMundo pagás un plan mensual fijo y nada más por reservar.', pt: 'As grandes plataformas ficam com cerca de 15% de cada reserva. No RentalMundo você paga um plano mensal fixo e nada mais por reserva.', en: 'Big platforms keep around 15% of every booking. On RentalMundo you pay a fixed monthly plan and nothing per booking.' })}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 22 }}>
                <Link className="btn ambar" href="/registro-establecimiento">{t({ es: 'Que aparezca mi alojamiento gratis', pt: 'Anunciar minha hospedagem grátis', en: 'List my property for free' })}</Link>
                <Link className="btn linea" href="#planes">{t({ es: 'Ver planes', pt: 'Ver planos', en: 'See plans' })}</Link>
              </div>
            </div>
            <ul style={{ margin: 0, paddingLeft: '1.1em', display: 'grid', gap: 10 }}>
              <li><b>{t({ es: 'Cero comisiones, siempre.', pt: 'Zero comissão, sempre.', en: 'Zero commission, always.' })}</b> {t({ es: 'Sin porcentaje sobre ventas, sin cargo por noche ni por huésped.', pt: 'Sem porcentagem sobre vendas, sem taxa por noite nem por hóspede.', en: 'No percentage of sales, no per-night or per-guest fee.' })}</li>
              <li><b>{t({ es: 'Contacto directo con el viajero.', pt: 'Contato direto com o viajante.', en: 'Direct contact with travelers.' })}</b> {t({ es: 'El cliente queda en tu agenda, no en la de un intermediario.', pt: 'O cliente fica na sua agenda, não na de um intermediário.', en: 'The guest stays in your contacts, not a middleman’s.' })}</li>
              <li><b>{t({ es: 'Precio fijo en pesos.', pt: 'Preço mensal fixo.', en: 'Fixed monthly price.' })}</b> {t({ es: 'Sabés desde el primer día cuánto pagás por mes.', pt: 'Você sabe desde o primeiro dia quanto paga por mês.', en: 'You know from day one what you pay each month.' })}</li>
              <li><b>{t({ es: 'Empezás gratis.', pt: 'Comece grátis.', en: 'Start free.' })}</b> {t({ es: 'Subís de plan cuando lo necesitás y cancelás cuando quieras.', pt: 'Mude de plano quando precisar e cancele quando quiser.', en: 'Upgrade when you need to and cancel anytime.' })}</li>
            </ul>
          </div>
        </section>

        {pagos.length > 0 && (
          <section className="banda banda-e" id="calculadora" data-bg="#F5F9FC" data-fg="#183247" style={escena('#F5F9FC', '#183247', '#0877B8')} aria-labelledby="t2">
            <div className="ancho">
              <div className="cabeza"><div><h2 id="t2" className="titulo">{t({ es: 'Calculá cuánto te queda con RentalMundo', pt: 'Calcule quanto sobra para você com o RentalMundo', en: 'See how much more you keep with RentalMundo' })}</h2><p>{t({ es: 'Poné tus números de un mes y compará la comisión que pagás hoy con un plan fijo.', pt: 'Coloque os números de um mês e compare a comissão que você paga hoje com um plano fixo.', en: 'Enter a month’s numbers and compare today’s commission with a fixed plan.' })}</p></div></div>
              <Calculadora l={l} planes={pagos.map((p) => ({ code: p.code, name: p.name, ars: precioArs(p, cambio) }))} inicial={base?.code ?? pagos[0].code} />
            </div>
          </section>
        )}

        <section className="banda banda-e" id="planes" data-bg="#FFFFFF" data-fg="#183247" style={escena('#FFFFFF', '#183247', '#0877B8')} aria-labelledby="t3">
          <div className="ancho">
            <div className="cabeza"><div><h2 id="t3" className="titulo">{t({ es: 'Un plan para cada etapa de tu alojamiento', pt: 'Um plano para cada fase da sua hospedagem', en: 'A plan for every stage of your property' })}</h2><p>{t({ es: 'En todos los planes, la comisión por reserva es $0. Cambiás de plan o cancelás cuando quieras; si un pago no entra, se pausan solo las funciones pagas y tus datos no se borran.', pt: 'Em todos os planos, a comissão por reserva é 0. Você muda de plano ou cancela quando quiser; se um pagamento não entrar, só as funções pagas são pausadas e seus dados não são apagados.', en: 'On every plan, the booking commission is 0. Change or cancel anytime; if a payment fails, only paid features pause and your data is kept.' })}</p></div></div>
            <Planes planes={planes} cambio={cambio} l={l} />
          </div>
        </section>

        <section className="banda banda-e" id="herramientas" data-bg="#F5F9FC" data-fg="#183247" style={escena('#F5F9FC', '#183247', '#0877B8')} aria-labelledby="t4">
          <div className="ancho">
            <div className="cabeza"><div><h2 id="t4" className="titulo">{t({ es: 'Para qué te sirve cada herramienta', pt: 'Para que serve cada ferramenta', en: 'What each tool does for you' })}</h2><p>{t({ es: 'Tocá cada una para ver qué resuelve en el día a día y desde qué plan la tenés.', pt: 'Toque em cada uma para ver o que resolve no dia a dia e a partir de qual plano está incluída.', en: 'Tap each one to see what it solves day to day and which plan includes it.' })}</p></div></div>
            <div className="dos">{HERRAMIENTAS.map((h) => (
              <details key={h.f} className="caja"><summary><span>{t(h.n)}</span><span className="sello dir">{t({ es: 'Desde', pt: 'A partir do', en: 'From' })} {planQueIncluye(planes, h.f)?.name ?? '—'}</span></summary>
                <div><p style={{ margin: '0 0 6px' }}>{t(h.p)}</p><p className="chica" style={{ margin: 0 }}>{t(h.e)}</p></div></details>
            ))}</div>
          </div>
        </section>

        <section className="banda banda-e" id="descuento-anda" data-bg="#F5F9FC" data-fg="#183247" style={escena('#F5F9FC', '#183247', '#FF8A00')} aria-labelledby="tda">
          <div className="ancho dos" style={{ alignItems: 'center' }}>
            <div>
              <h2 id="tda" className="titulo">{t({ es: 'Ofrecé un descuento RentalMundo y aparecé primero', pt: 'Ofereça um desconto RentalMundo e apareça primeiro', en: 'Offer a RentalMundo discount and show up first' })}</h2>
              <p>{t({ es: 'Elegís un porcentaje exclusivo para viajeros con cuenta RentalMundo y cuántas reservas por mes lo usan. A cambio, tu alojamiento:', pt: 'Você escolhe uma porcentagem exclusiva para viajantes com conta RentalMundo e quantas reservas por mês podem usá-la. Em troca, sua hospedagem:', en: 'Choose a percentage just for travelers with a RentalMundo account and how many bookings per month can use it. In return, your property:' })}</p>
              <ul>
                <li>{t({ es: 'sale antes en el buscador, apenas después de los destacados;', pt: 'aparece antes na busca, logo depois dos destaques;', en: 'shows up earlier in search, right after featured properties;' })}</li>
                <li>{t({ es: 'lleva el sello “% menos con cuenta RentalMundo” en su tarjeta y en su ficha;', pt: 'leva o selo “% a menos com conta RentalMundo” no cartão e na ficha;', en: 'gets the “% off with a RentalMundo account” label on its card and listing;' })}</li>
                <li>{t({ es: 'entra en las campañas y publicaciones de RentalMundo para viajeros.', pt: 'entra nas campanhas e publicações do RentalMundo para viajantes.', en: 'joins RentalMundo’s campaigns and posts for travelers.' })}</li>
              </ul>
              <p>{t({ es: 'Vos controlás el costo: con un cupo de 10 reservas por mes, el descuento se pausa solo cuando se completa. Y como no pagás comisión, aun con descuento te queda más que en una plataforma que cobra entre el 15 y el 20 %.', pt: 'Você controla o custo: com um limite de 10 reservas por mês, o desconto pausa sozinho quando se completa. E como não paga comissão, mesmo com desconto sobra mais do que numa plataforma que cobra entre 15 e 20%.', en: 'You control the cost: with a cap of 10 bookings a month, the discount pauses itself when reached. And with no commission, you keep more even with the discount than on a platform charging 15–20%.' })}</p>
            </div>
            <div className="tarjeta" style={{ display: 'grid', gap: 10 }}>
              <h3 className="subtitulo" style={{ fontSize: 20 }}>{t({ es: 'Además, como en Booking', pt: 'Além disso, como no Booking', en: 'Plus, just like on Booking' })}</h3>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                <li>{t({ es: 'Tarifas no reembolsables, con desayuno o flexibles', pt: 'Tarifas não reembolsáveis, com café da manhã ou flexíveis', en: 'Non-refundable, breakfast or flexible rates' })}</li>
                <li>{t({ es: 'Precios de temporada y estadía mínima', pt: 'Preços de temporada e estadia mínima', en: 'Seasonal prices and minimum stay' })}</li>
                <li>{t({ es: 'Promociones por estadía larga, reserva anticipada y último minuto', pt: 'Promoções por estadia longa, reserva antecipada e última hora', en: 'Long-stay, early-bird and last-minute deals' })}</li>
                <li>{t({ es: 'Calendario sincronizado con Booking, Airbnb, Expedia y otros', pt: 'Calendário sincronizado com Booking, Airbnb, Expedia e outros', en: 'Calendar synced with Booking, Airbnb, Expedia and more' })}</li>
              </ul>
              <p className="chica" style={{ margin: 0 }}>{t({ es: `Desde el plan ${reservaNombre}.`, pt: `A partir do plano ${reservaNombre}.`, en: `From the ${reservaNombre} plan.` })}</p>
            </div>
          </div>
        </section>

        <section className="banda banda-e" id="preguntas" data-bg="#FFFFFF" data-fg="#183247" style={escena('#FFFFFF', '#183247', '#0877B8')} aria-labelledby="tfaq">
          <div className="ancho" style={{ display: 'grid', gap: 20, maxWidth: 860 }}>
            <h2 id="tfaq" className="titulo">{t({ es: 'Preguntas frecuentes', pt: 'Perguntas frequentes', en: 'Frequently asked questions' })}</h2>
            <div className="faq">{faq.map(([q, r]) => <details key={q}><summary>{q}</summary><p>{r}</p></details>)}</div>
            <JsonLd datos={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, r]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r } })) }} />
          </div>
        </section>

        <section className="banda banda-e" data-bg="#073B68" data-fg="#F5F9FC" style={escena('#073B68', '#F5F9FC', '#0877B8')} aria-labelledby="t5">
          <div className="ancho" style={{ display: 'flex', flexWrap: 'wrap', gap: 24, justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ maxWidth: 700 }}><h2 id="t5" className="titulo">{t({ es: `Probá ${reservaNombre} 30 días gratis`, pt: `Teste o ${reservaNombre} por 30 dias grátis`, en: `Try ${reservaNombre} free for 30 days` })}</h2>
              <p>{t({ es: 'Publicás gratis y tenés 30 días del gestor de reservas sin costo. Si no seguís, pasás solo al plan gratis sin perder nada. Y si preferís, el asistente te ayuda a cargar la ficha hablando.', pt: 'Você anuncia grátis e tem 30 dias do gestor de reservas sem custo. Se não continuar, passa sozinho para o plano grátis sem perder nada. E se preferir, o assistente te ajuda a montar a ficha falando.', en: 'List for free and get 30 days of the booking manager at no cost. If you don’t continue, you move to the free plan automatically and keep everything. Prefer talking? Our assistant can help you fill in your listing by voice.' })}</p></div>
            <Link className="btn" href="/registro-establecimiento">{t({ es: 'Registrar mi alojamiento', pt: 'Cadastrar minha hospedagem', en: 'Register my property' })}</Link>
          </div>
        </section>
      </main>
      <Pie />
    </>
  )
}
