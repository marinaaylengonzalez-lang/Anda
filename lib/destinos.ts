// Páginas de destino con URL legible (/alojamientos/misiones/puerto-iguazu) y texto propio por destino.
// Los textos son descripciones generales del lugar: sin precios, distancias ni cifras que puedan cambiar.
import type { Idioma, Txt } from './idioma-textos'

/** "Foz do Iguaçu" → "foz-do-iguacu" */
export const slugCiudad = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)

/** Ruta legible de una provincia o una ciudad. */
export const rutaDestino = (provincia: string, ciudad?: string | null) =>
  `/alojamientos/${provincia}${ciudad ? `/${slugCiudad(ciudad)}` : ''}`

type Texto = { titulo: Txt; parrafos: Txt[] }

export const TEXTOS_DESTINO: Record<string, Texto> = {
  'misiones/puerto-iguazu': {
    titulo: { es: 'Alojarse en Puerto Iguazú', en: 'Where to stay in Puerto Iguazú', pt: 'Onde ficar em Puerto Iguazú' },
    parrafos: [
      { es: 'Puerto Iguazú es la puerta de entrada al lado argentino de las Cataratas del Iguazú, dentro del Parque Nacional Iguazú. Desde ahí se recorren las pasarelas de la Garganta del Diablo y los circuitos superior e inferior, en plena selva misionera. La ciudad está en la Triple Frontera, donde se juntan Argentina, Brasil y Paraguay, y el Hito Tres Fronteras es uno de sus miradores más visitados.', en: 'Puerto Iguazú is the gateway to the Argentine side of Iguazú Falls, inside Iguazú National Park, where walkways lead to the Devil’s Throat and the upper and lower trails through the rainforest. The town sits on the Triple Frontier, where Argentina, Brazil and Paraguay meet.', pt: 'Puerto Iguazú é a porta de entrada do lado argentino das Cataratas do Iguaçu, dentro do Parque Nacional Iguazú. Dali se percorrem as passarelas da Garganta do Diabo e os circuitos superior e inferior, no meio da mata. A cidade fica na Tríplice Fronteira, onde se encontram Argentina, Brasil e Paraguai.' },
      { es: 'Para alojarse, el centro queda cerca de la terminal, restaurantes y comercios, y es práctico si no tenés auto. Sobre la ruta que va al parque hay cabañas, posadas y lodges rodeados de selva, más tranquilos. El clima es cálido y húmedo casi todo el año, así que conviene preguntar por aire acondicionado y pileta.', en: 'Downtown is close to the bus station, restaurants and shops, handy without a car. Along the road to the park you’ll find cabins, inns and jungle lodges in a quieter setting. It’s warm and humid most of the year, so ask about air conditioning and a pool.', pt: 'O centro fica perto da rodoviária, restaurantes e lojas, prático para quem está sem carro. Na estrada que leva ao parque há cabanas, pousadas e lodges cercados de mata, mais tranquilos. O clima é quente e úmido quase o ano todo: vale perguntar por ar-condicionado e piscina.' },
    ],
  },
  'parana/foz-do-iguacu': {
    titulo: { es: 'Alojarse en Foz do Iguaçu', en: 'Where to stay in Foz do Iguaçu', pt: 'Onde ficar em Foz do Iguaçu' },
    parrafos: [
      { es: 'Foz do Iguaçu es la ciudad brasileña de las Cataratas. Desde el Parque Nacional do Iguaçu se tiene la vista panorámica de los saltos, que complementa el recorrido del lado argentino. Además están el Parque das Aves, la represa de Itaipú y el Marco das Três Fronteiras, y por el Puente de la Amistad se cruza a Ciudad del Este, en Paraguay.', en: 'Foz do Iguaçu is the Brazilian city of the falls. Iguaçu National Park offers the panoramic view that complements the Argentine side. Nearby are Parque das Aves, the Itaipu dam and the Three Borders Landmark, and the Friendship Bridge leads to Ciudad del Este, Paraguay.', pt: 'Foz do Iguaçu é a cidade brasileira das Cataratas. No Parque Nacional do Iguaçu está a vista panorâmica das quedas, que completa o passeio do lado argentino. A cidade tem ainda o Parque das Aves, a usina de Itaipu e o Marco das Três Fronteiras, e pela Ponte da Amizade se chega a Ciudad del Este, no Paraguai.' },
      { es: 'El centro concentra comercios, restaurantes y la terminal. Sobre la Avenida das Cataratas, camino al parque, hay hoteles y posadas con más verde. Muchos viajeros combinan los dos lados: dormir en Foz o en Puerto Iguazú y cruzar el puente para ver las cataratas desde ambos países.', en: 'Downtown has shops, restaurants and the bus station. Along Avenida das Cataratas, on the way to the park, there are greener hotels and inns. Many travelers combine both sides, staying in Foz or Puerto Iguazú and crossing the bridge.', pt: 'O centro reúne comércio, restaurantes e a rodoviária. Na Avenida das Cataratas, a caminho do parque, há hotéis e pousadas com mais verde. Muitos viajantes combinam os dois lados: ficam em Foz ou em Puerto Iguazú e atravessam a ponte para ver as quedas dos dois países.' },
    ],
  },
  'rio-de-janeiro/rio-de-janeiro': {
    titulo: { es: 'Alojarse en Rio de Janeiro', en: 'Where to stay in Rio de Janeiro', pt: 'Onde ficar no Rio de Janeiro' },
    parrafos: [
      { es: 'Rio de Janeiro mezcla playa, morros y ciudad. Copacabana, Ipanema y Leblon son las playas más conocidas, y el Cristo Redentor en el Corcovado y el Pan de Azúcar son las vistas clásicas. Santa Teresa y Lapa suman barrios con historia, música y vida nocturna.', en: 'Rio de Janeiro blends beaches, hills and city. Copacabana, Ipanema and Leblon are the best-known beaches, and Christ the Redeemer on Corcovado and Sugarloaf Mountain are the classic views. Santa Teresa and Lapa add history, music and nightlife.', pt: 'O Rio de Janeiro mistura praia, morros e cidade. Copacabana, Ipanema e Leblon são as praias mais conhecidas, e o Cristo Redentor no Corcovado e o Pão de Açúcar são as vistas clássicas. Santa Teresa e a Lapa somam bairros com história, música e vida noturna.' },
      { es: 'La mayoría de los viajeros se aloja en la Zona Sur, cerca de la playa y del metro. Copacabana tiene mucha oferta de departamentos y hoteles; Ipanema y Leblon son más tranquilos. Si viajás en verano o en Carnaval, conviene consultar con tiempo.', en: 'Most travelers stay in the South Zone, near the beach and the metro. Copacabana has plenty of apartments and hotels; Ipanema and Leblon are quieter. In summer or Carnival, ask well ahead.', pt: 'A maioria dos viajantes fica na Zona Sul, perto da praia e do metrô. Copacabana tem muita oferta de apartamentos e hotéis; Ipanema e Leblon são mais tranquilos. No verão ou no Carnaval, vale consultar com antecedência.' },
    ],
  },
  'santa-catarina/florianopolis': {
    titulo: { es: 'Alojarse en Florianópolis', en: 'Where to stay in Florianópolis', pt: 'Onde ficar em Florianópolis' },
    parrafos: [
      { es: 'Florianópolis, «Floripa», está casi toda sobre la isla de Santa Catarina y tiene playas para cada gusto: el norte, con Canasvieiras, Ingleses y Jurerê, de aguas más calmas y muy elegido por familias argentinas; el este, con Joaquina y Mole, de olas y surf; y el sur, más agreste, con Campeche y Armação.', en: 'Florianópolis, “Floripa”, lies mostly on Santa Catarina Island, with beaches for every taste: calmer waters in the north (Canasvieiras, Ingleses, Jurerê), waves and surf in the east (Joaquina, Mole) and a wilder south (Campeche, Armação).', pt: 'Florianópolis, a Floripa, fica quase toda na Ilha de Santa Catarina e tem praias para todos os gostos: o norte, com Canasvieiras, Ingleses e Jurerê, de águas mais calmas; o leste, com Joaquina e Mole, de ondas e surfe; e o sul, mais rústico, com Campeche e Armação.' },
      { es: 'En el centro de la isla está la Lagoa da Conceição, con restaurantes y movimiento de noche. Para elegir dónde dormir, pensá qué playa querés tener cerca, porque moverse por la isla en temporada alta lleva tiempo. Los departamentos y casas con cocina son una opción muy usada para grupos y familias.', en: 'In the middle of the island, Lagoa da Conceição has restaurants and nightlife. Pick the beach you want nearby, since getting around in high season takes time. Apartments and houses with a kitchen are popular with families and groups.', pt: 'No meio da ilha fica a Lagoa da Conceição, com restaurantes e vida noturna. Escolha onde ficar pela praia que você quer ter perto, porque circular pela ilha na alta temporada leva tempo. Apartamentos e casas com cozinha são muito usados por famílias e grupos.' },
    ],
  },
  'rio-negro/bariloche': {
    titulo: { es: 'Alojarse en Bariloche', en: 'Where to stay in Bariloche', pt: 'Onde ficar em Bariloche' },
    parrafos: [
      { es: 'San Carlos de Bariloche está a orillas del lago Nahuel Huapi, rodeada de montañas y bosques. En invierno es destino de nieve, con el cerro Catedral, y el resto del año invita a recorrer el Circuito Chico, navegar los lagos y hacer trekking. El chocolate y la cerveza artesanal son parte del paseo.', en: 'San Carlos de Bariloche sits on Lake Nahuel Huapi, surrounded by mountains and forests. In winter it’s a ski destination with Cerro Catedral; the rest of the year it’s about the Circuito Chico drive, lake trips and hiking.', pt: 'San Carlos de Bariloche fica às margens do lago Nahuel Huapi, cercada de montanhas e bosques. No inverno é destino de neve, com o Cerro Catedral, e no resto do ano convida a percorrer o Circuito Chico, navegar pelos lagos e fazer trilhas.' },
      { es: 'El centro es cómodo para moverse a pie y tener todo cerca. Sobre la avenida Bustillo, hacia los kilómetros del oeste, hay cabañas y hosterías con vista al lago, más tranquilas pero que suelen necesitar auto o colectivo. Si vas por la nieve, preguntá por calefacción y cercanía al cerro.', en: 'Downtown is walkable with everything close by. Along Avenida Bustillo, heading west, there are cabins and inns with lake views, quieter but usually needing a car or bus. For ski trips, ask about heating and distance to the mountain.', pt: 'O centro é prático para andar a pé e ter tudo perto. Na avenida Bustillo, rumo ao oeste, há cabanas e hosterias com vista para o lago, mais tranquilas, mas que costumam exigir carro ou ônibus. Para a neve, pergunte por calefação e distância até o cerro.' },
    ],
  },
  'santa-cruz/el-chalten': {
    titulo: { es: 'Alojarse en El Chaltén', en: 'Where to stay in El Chaltén', pt: 'Onde ficar em El Chaltén' },
    parrafos: [
      { es: 'El Chaltén es la capital nacional del trekking. Está dentro del Parque Nacional Los Glaciares, al pie del Fitz Roy y del Cerro Torre, y los senderos a la Laguna de los Tres o a la Laguna Torre salen caminando desde el mismo pueblo.', en: 'El Chaltén is Argentina’s trekking capital, inside Los Glaciares National Park at the foot of Fitz Roy and Cerro Torre. Trails to Laguna de los Tres or Laguna Torre start right in town.', pt: 'El Chaltén é a capital nacional do trekking. Fica dentro do Parque Nacional Los Glaciares, aos pés do Fitz Roy e do Cerro Torre, e as trilhas para a Laguna de los Tres ou a Laguna Torre saem a pé do próprio povoado.' },
      { es: 'Es un pueblo chico, así que casi todo queda cerca: hostels, hosterías y cabañas. La temporada fuerte es en primavera y verano, cuando hay más servicios abiertos. El clima cambia rápido y el viento es protagonista: conviene reservar con tiempo y dejar días de margen para las caminatas.', en: 'It’s a small village, so hostels, inns and cabins are all close by. Peak season is spring and summer. Weather changes fast and wind is strong: book ahead and leave spare days for hikes.', pt: 'É um povoado pequeno, então quase tudo fica perto: hostels, hosterias e cabanas. A temporada forte é na primavera e no verão. O clima muda rápido e o vento é protagonista: reserve com antecedência e deixe dias de folga para as trilhas.' },
    ],
  },
  'santa-cruz/el-calafate': {
    titulo: { es: 'Alojarse en El Calafate', en: 'Where to stay in El Calafate', pt: 'Onde ficar em El Calafate' },
    parrafos: [
      { es: 'El Calafate, a orillas del Lago Argentino, es la base para visitar el glaciar Perito Moreno y el resto del Parque Nacional Los Glaciares. Desde la ciudad salen las excursiones a las pasarelas del glaciar, las navegaciones y los traslados hacia El Chaltén.', en: 'El Calafate, on Lake Argentino, is the base for visiting Perito Moreno glacier and the rest of Los Glaciares National Park, with tours to the glacier walkways, boat trips and transfers to El Chaltén.', pt: 'El Calafate, às margens do Lago Argentino, é a base para visitar a geleira Perito Moreno e o resto do Parque Nacional Los Glaciares. Da cidade saem os passeios às passarelas da geleira, as navegações e os traslados para El Chaltén.' },
      { es: 'La avenida del Libertador concentra restaurantes y comercios, y alojarse cerca es práctico para salir temprano a las excursiones. En las zonas altas hay hoteles y cabañas con vista al lago. En temporada alta la demanda crece, así que conviene consultar con anticipación.', en: 'Avenida del Libertador has restaurants and shops, and staying nearby makes early tours easy. Higher areas offer hotels and cabins with lake views. Demand grows in high season, so ask ahead.', pt: 'A avenida del Libertador concentra restaurantes e lojas, e ficar perto facilita sair cedo para os passeios. Nas partes altas há hotéis e cabanas com vista para o lago. Na alta temporada a procura cresce: consulte com antecedência.' },
    ],
  },
  'jujuy': {
    titulo: { es: 'Alojarse en Jujuy y la Quebrada de Humahuaca', en: 'Where to stay in Jujuy and the Quebrada de Humahuaca', pt: 'Onde ficar em Jujuy e na Quebrada de Humahuaca' },
    parrafos: [
      { es: 'La Quebrada de Humahuaca, Patrimonio de la Humanidad, es un valle de cerros de colores y pueblos de adobe. Purmamarca tiene el Cerro de los Siete Colores, Tilcara su Pucará, y desde Humahuaca se sube a la Serranía del Hornocal. La cultura andina, las comidas regionales y las fiestas populares son parte del viaje.', en: 'The Quebrada de Humahuaca, a World Heritage Site, is a valley of colorful hills and adobe villages: Purmamarca’s Hill of Seven Colors, Tilcara’s Pucará and the Hornocal range near Humahuaca.', pt: 'A Quebrada de Humahuaca, Patrimônio da Humanidade, é um vale de montanhas coloridas e povoados de adobe. Purmamarca tem o Cerro de los Siete Colores, Tilcara o seu Pucará, e de Humahuaca se sobe à Serranía del Hornocal.' },
      { es: 'Muchos viajeros eligen un pueblo como base, Purmamarca, Tilcara o Humahuaca, y desde ahí recorren la quebrada. San Salvador de Jujuy queda más cerca del aeropuerto. Hay que tener en cuenta la altura: conviene ir de a poco, tomar agua y descansar el primer día.', en: 'Many travelers pick one village as a base, Purmamarca, Tilcara or Humahuaca, while San Salvador de Jujuy is closer to the airport. Mind the altitude: take it slow and rest on the first day.', pt: 'Muitos viajantes escolhem um povoado como base, Purmamarca, Tilcara ou Humahuaca, e dali percorrem a quebrada. San Salvador de Jujuy fica mais perto do aeroporto. Atenção à altitude: vá com calma e descanse no primeiro dia.' },
    ],
  },
  'caba': {
    titulo: { es: 'Alojarse en la Ciudad de Buenos Aires', en: 'Where to stay in Buenos Aires City', pt: 'Onde ficar em Buenos Aires' },
    parrafos: [
      { es: 'Buenos Aires es una ciudad para caminar por barrios: San Telmo con su feria y su tango, La Boca y Caminito, Recoleta y sus museos, Palermo con bares, plazas y bosques, y Puerto Madero junto al río. La oferta de teatro, gastronomía y vida nocturna es enorme todo el año.', en: 'Buenos Aires is a city of neighborhoods: San Telmo with its market and tango, La Boca and Caminito, Recoleta and its museums, Palermo with bars and parks, and Puerto Madero by the river.', pt: 'Buenos Aires é uma cidade para conhecer a pé pelos bairros: San Telmo com sua feira e o tango, La Boca e o Caminito, Recoleta e seus museus, Palermo com bares e parques, e Puerto Madero junto ao rio.' },
      { es: 'Palermo y Recoleta son las zonas más elegidas para alojarse, con buena conexión de subte y colectivos. El centro y San Telmo quedan cerca de los paseos históricos. Hay muchos departamentos temporarios, una opción cómoda para estadías de varios días.', en: 'Palermo and Recoleta are the most popular areas to stay, well connected by subway and bus. Downtown and San Telmo are close to the historic sights. Short-term apartments are a comfortable choice for longer stays.', pt: 'Palermo e Recoleta são as regiões mais procuradas para se hospedar, com boa ligação de metrô e ônibus. O centro e San Telmo ficam perto dos passeios históricos. Há muitos apartamentos de temporada, uma opção confortável para estadias de vários dias.' },
    ],
  },
  'santa-fe/rosario': {
    titulo: { es: 'Alojarse en Rosario', en: 'Where to stay in Rosario', pt: 'Onde ficar em Rosário' },
    parrafos: [
      { es: 'Rosario se recorre junto al río Paraná: el Monumento a la Bandera, la costanera con sus parques y las islas de enfrente, a las que se cruza en lancha. Es una ciudad universitaria, con mucha vida cultural, bares y propuestas gastronómicas.', en: 'Rosario is best explored along the Paraná River: the National Flag Memorial, the riverside parks and the islands across the water, reached by boat. It’s a lively university city with plenty of culture and food.', pt: 'Rosário se percorre junto ao rio Paraná: o Monumento à Bandeira, a orla com seus parques e as ilhas em frente, onde se chega de lancha. É uma cidade universitária, com muita vida cultural, bares e gastronomia.' },
      { es: 'El centro y la zona de la costanera son prácticos para moverse caminando. El barrio Pichincha concentra bares y restaurantes. Para escapadas de fin de semana, los departamentos temporarios son una opción muy usada.', en: 'Downtown and the riverside are easy to explore on foot, and the Pichincha area is packed with bars and restaurants. Short-term apartments are popular for weekend trips.', pt: 'O centro e a orla são práticos para andar a pé. O bairro Pichincha concentra bares e restaurantes. Para fins de semana, apartamentos de temporada são uma opção muito usada.' },
    ],
  },
}

/** Párrafo común: cómo se reserva en RentalMundo. */
export const COMO_RESERVAR: Txt = {
  es: 'En RentalMundo reservás directo con el alojamiento: no hay comisión por reserva, hablás con quien te recibe y le pagás a él. Revisá en cada ficha el precio, la política de cancelación y las fechas libres.',
  en: 'On RentalMundo you book directly with the property: no booking commission, you talk to your host and pay them. Check the price, cancellation policy and free dates on each page.',
  pt: 'No RentalMundo você reserva direto com a hospedagem: não há comissão por reserva, você fala com quem te recebe e paga direto a ela. Confira em cada página o preço, a política de cancelamento e as datas livres.',
}

/** Nombre bien escrito de cada destino con texto (para títulos, aunque todavía no haya alojamientos cargados). */
export const NOMBRE_DESTINO: Record<string, string> = {
  'misiones/puerto-iguazu': 'Puerto Iguazú', 'parana/foz-do-iguacu': 'Foz do Iguaçu', 'rio-de-janeiro/rio-de-janeiro': 'Rio de Janeiro',
  'santa-catarina/florianopolis': 'Florianópolis', 'rio-negro/bariloche': 'Bariloche', 'santa-cruz/el-chalten': 'El Chaltén',
  'santa-cruz/el-calafate': 'El Calafate', 'santa-fe/rosario': 'Rosario',
}

export const textoDestino = (provincia: string, ciudad?: string) => TEXTOS_DESTINO[ciudad ? `${provincia}/${ciudad}` : provincia]
export type { Idioma }
