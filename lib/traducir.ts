// Traducción por diccionario para textos compartidos entre el panel y las páginas públicas (por ahora, los planes).
// Portugués: el mismo diccionario del panel (lib/panel-pt). Inglés: el de abajo. Lo que falta se ve en castellano.
import type { Idioma } from './idioma-textos'
import { PT } from './panel-pt'

const PT_EXTRA: Record<string, string> = {
  'Base': 'Base', 'Descuento RentalMundo (te sube un escalón más)': 'Desconto RentalMundo (sobe mais um degrau)',
  'Reservas': 'Reservas', 'Videos tipo reel en tu ficha (hasta 3)': 'Vídeos tipo reel na sua ficha (até 3)', 'Anual': 'Anual',
}

const EN: Record<string, string> = {
  'Sin límite': 'Unlimited', 'Comisión por reserva': 'Booking commission', 'Visibilidad': 'Visibility',
  'Ficha en el buscador y el mapa': 'Listing in search and on the map', 'Lugar en los resultados': 'Position in results', 'Base': 'Base', 'Primero': 'First',
  'Insignia Verificado': 'Verified badge', 'Sello Destacado': 'Featured label', 'Descuento RentalMundo (te sube un escalón más)': 'RentalMundo discount (moves you up one more step)',
  'Contacto': 'Contact', 'Botón de WhatsApp directo': 'Direct WhatsApp button', 'Teléfono, email, web y redes': 'Phone, email, website and social media',
  'Fotos por alojamiento': 'Photos per property', 'Videos tipo reel en tu ficha': 'Reel-style videos on your listing', 'Reservas': 'Bookings',
  'Reservas online sin comisión': 'Commission-free online bookings', 'Gestor de reservas y calendario': 'Booking manager and calendar',
  'Calendario sincronizado con Booking y Airbnb': 'Calendar synced with Booking and Airbnb',
  'Precios por fecha (temporada alta, findes largos), tarifas y promociones': 'Prices by date (high season, long weekends), rates and promotions',
  'Cobrás la seña online con tu Mercado Pago': 'Collect deposits online with your Mercado Pago', 'Desglose de IVA y limpieza para tu factura': 'VAT and cleaning breakdown for your invoice',
  'Llegadas, salidas y lista de limpieza del día': 'Daily arrivals, departures and cleaning list',
  'Equipo con usuario y pantalla propia (administradores, recepción, limpieza)': 'Team members with their own login and screen (admins, front desk, cleaning)',
  'Responder opiniones de huéspedes': 'Reply to guest reviews', 'Datos y clientes': 'Data and guests', 'Visitas, consultas y tu lugar en la ciudad': 'Visits, inquiries and your ranking in town',
  'Estadísticas de reservas': 'Booking statistics', 'Ocupación, ingresos y tarifa promedio': 'Occupancy, revenue and average rate',
  'Ficha de huéspedes: quién vuelve y cuánto gastó': 'Guest records: who comes back and how much they spent', 'Mensajes listos por WhatsApp': 'Ready-made WhatsApp messages',
  'Varios alojamientos': 'Multiple properties', 'Alojamientos incluidos': 'Properties included', 'Tu alojamiento en nuestras publicidades en Instagram y Facebook': 'Your property in our Instagram and Facebook ads',
  'Soporte prioritario por WhatsApp': 'Priority WhatsApp support', 'Gratis para siempre, sin tarjeta': 'Free forever, no card needed',
  'Insignia Verificado y aparecés antes que los perfiles gratis': 'Verified badge and you show up above free profiles',
  'Reservas online sin comisión. Probalo 30 días gratis': 'Commission-free online bookings. Try it free for 30 days',
  'Cobrás la seña con tu Mercado Pago y sumás videos tipo reel': 'Collect deposits with Mercado Pago and add reel-style videos',
  'Primero en los resultados y en nuestras publicidades en redes': 'First in results and in our social media ads',
  'Tu ficha en el buscador y el mapa': 'Your listing in search and on the map', 'Hasta 5 fotos': 'Up to 5 photos', 'Las opiniones de tus huéspedes': 'Your guests’ reviews',
  'Botón de WhatsApp con las fechas ya escritas': 'WhatsApp button with the dates already filled in', 'Hasta 20 fotos': 'Up to 20 photos',
  'Cuántos te visitan, cuántos te escriben y en qué lugar aparecés': 'How many people visit, message you and where you rank',
  'Todo lo de Conectá, más:': 'Everything in Conectá, plus:', 'Reservas online y gestor con calendario': 'Online bookings and calendar manager',
  'Sincronizado con Booking y Airbnb': 'Synced with Booking and Airbnb', 'Tarifas, promociones y descuento RentalMundo': 'Rates, promotions and RentalMundo discount',
  'Respondés opiniones · 40 fotos': 'Reply to reviews · 40 photos', 'Todo lo de Reservá, más:': 'Everything in Reservá, plus:',
  'Seña online con tu Mercado Pago, sin comisión de RentalMundo': 'Online deposits with your Mercado Pago, no RentalMundo commission',
  'Videos tipo reel en tu ficha (hasta 3)': 'Reel-style videos on your listing (up to 3)', 'Mensajes listos: recordatorio, opinión y volver': 'Ready-made messages: reminder, review and come back',
  'Hasta 80 fotos': 'Up to 80 photos', 'Todo lo de Gestioná, más:': 'Everything in Gestioná, plus:', 'Salís en nuestras publicidades en Instagram y Facebook': 'You appear in our Instagram and Facebook ads',
  'Hasta 10 alojamientos con distinta dirección': 'Up to 10 properties at different addresses', 'Hasta 10 videos y fotos sin límite': 'Up to 10 videos and unlimited photos',
  'Forma de pago': 'Billing period', 'Mensual': 'Monthly', 'Anual': 'Yearly', '2 meses gratis': '2 months free', 'Tu plan actual': 'Your current plan',
  'Recomendado para empezar a vender': 'Recommended to start selling', 'por mes': 'per month', 'Precio final en pesos': 'Final price in Argentine pesos', 'por año': 'per year',
  'Gratis': 'Free', 'Para siempre': 'Forever', 'Qué incluye': 'What’s included', 'Comparación de planes': 'Plan comparison', 'Incluido': 'Included', 'No incluido': 'Not included',
  'Precios en pesos argentinos. Pagando el año abonás 10 meses y usás 12. Sin comisión por reserva en ningún plan. Cambiás o cancelás cuando quieras.': 'Prices in Argentine pesos. Paying yearly you pay 10 months and use 12. No booking commission on any plan. Change or cancel anytime.',
  'En camino: avisos al celular, portal del huésped y control de caja. Van a sumarse a los planes sin cambiar el precio de quienes ya estén.': 'Coming soon: phone notifications, guest portal and cash control. They’ll be added to the plans without changing the price for current members.',
}

/** Devuelve una función que traduce un texto en castellano al idioma pedido. */
export const traducirA = (l: Idioma) => (s: string) =>
  l === 'pt' ? PT[s] ?? PT_EXTRA[s] ?? s : l === 'en' ? EN[s] ?? s : s
