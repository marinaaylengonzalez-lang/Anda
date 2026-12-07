/** Ilustraciones de marca (SVG propios). Solo usan archivos del propio sitio. */

export function Llave({ texto = 'Tu reserva' }: { texto?: string }) {
  return (
    <svg className="objeto" viewBox="0 0 400 520" role="img" aria-label="Llave de habitación con llavero de RentalMundo" style={{ ['--ow' as string]: '400px' }}>
      <ellipse cx="205" cy="500" rx="120" ry="13" fill="rgba(0,0,0,.28)" />
      <circle cx="210" cy="74" r="36" fill="none" stroke="#C99A47" strokeWidth="10" />
      <g transform="rotate(24 280 110)">
        <circle cx="262" cy="96" r="34" fill="#C99A47" /><circle cx="262" cy="96" r="11" fill="#073B68" />
        <rect x="255" y="126" width="14" height="190" rx="6" fill="#C99A47" /><rect x="258" y="130" width="3" height="180" fill="#F1D392" />
        <path d="M269 250h24v14h-12v12h14v14h-26Z" fill="#B38636" />
      </g>
      <g transform="rotate(-7 200 290)">
        <rect x="104" y="112" width="196" height="330" rx="34" fill="#C7D9E8" />
        <rect x="104" y="104" width="196" height="330" rx="34" fill="#FFFFFF" />
        <rect x="112" y="112" width="180" height="314" rx="28" fill="none" stroke="#FF8A00" strokeWidth="3" />
        <circle cx="202" cy="150" r="15" fill="#073B68" />
        <image href="/simbolo.png" x="147" y="190" width="110" height="130" preserveAspectRatio="xMidYMid meet" />
        <text x="202" y="392" textAnchor="middle" fontWeight="700" fontSize="24" fill="#073B68" style={{ fontFamily: 'inherit' }}>{texto}</text>
      </g>
    </svg>
  )
}

export function Montana() {
  return (
    <svg className="objeto" viewBox="0 0 480 420" role="img" aria-label="Cordillera nevada con un lago y bosque" style={{ ['--ow' as string]: '480px' }}>
      <ellipse cx="240" cy="404" rx="220" ry="14" fill="rgba(7, 59, 104,.3)" />
      <circle cx="350" cy="96" r="44" fill="#FF8A00" />
      <path d="M20 300L150 92l120 208Z" fill="#0A4A7F" /><path d="M150 92l120 208H200Z" fill="#073B68" />
      <path d="M150 92l-34 54 18-8 16 14 14-12 22 8Z" fill="#FFFFFF" />
      <path d="M190 300L320 124l140 176Z" fill="#1B6FA8" /><path d="M320 124l140 176h-80Z" fill="#0A4A7F" />
      <path d="M320 124l-30 40 16-6 14 12 14-10 20 6Z" fill="#FFFFFF" />
      <rect x="20" y="296" width="440" height="100" rx="14" fill="#065F94" />
      <path d="M40 316h400q-20 64-200 64T40 316Z" fill="#39A8E0" />
      <g className="lago"><line x1="90" y1="334" x2="200" y2="334" /><line x1="230" y1="346" x2="380" y2="346" /><line x1="140" y1="360" x2="300" y2="360" /></g>
      <g fill="#073B68"><path d="M44 300l16-46 16 46Z" /><path d="M70 300l13-36 13 36Z" /><path d="M404 300l16-48 16 48Z" /><path d="M430 300l12-34 12 34Z" /></g>
    </svg>
  )
}

export function Cabana() {
  return (
    <svg className="objeto" viewBox="0 0 440 420" role="img" aria-label="Cabaña de madera sobre pilotes con la luz encendida" style={{ ['--ow' as string]: '430px' }}>
      <ellipse cx="220" cy="398" rx="190" ry="14" fill="rgba(37,51,47,.2)" />
      <g fill="#7A4A23"><rect x="110" y="300" width="14" height="96" /><rect x="200" y="300" width="14" height="96" /><rect x="300" y="300" width="14" height="96" /></g>
      <rect x="70" y="286" width="300" height="20" rx="4" fill="#9C6030" /><rect x="70" y="286" width="300" height="5" fill="#C8884F" />
      <rect x="104" y="170" width="236" height="120" fill="#B9773F" />
      <g stroke="#9C6030" strokeWidth="3"><line x1="104" y1="200" x2="340" y2="200" /><line x1="104" y1="230" x2="340" y2="230" /><line x1="104" y1="260" x2="340" y2="260" /></g>
      <path d="M70 186L222 60l152 126h-26L222 92 96 186Z" fill="#073B68" /><path d="M70 186L222 60l8 7L82 186Z" fill="#0A4A7F" />
      <rect x="196" y="214" width="52" height="76" rx="4" fill="#5E3A1B" />
      <rect x="128" y="208" width="44" height="40" rx="4" fill="#F6D58E" /><rect x="272" y="208" width="44" height="40" rx="4" fill="#F6D58E" />
      <path d="M150 208v40M128 228h44M294 208v40M272 228h44" stroke="#B9773F" strokeWidth="3" />
      <path d="M206 140a16 16 0 0 1 32 0v14h-32Z" fill="#F6D58E" />
    </svg>
  )
}

/**
 * Reemplazo sobrio cuando el alojamiento todavía no subió fotos: fondo de la marca y el pin con la órbita.
 * El tono varía apenas según el nombre, para que una grilla de perfiles sin foto no se vea repetida.
 */
export function Paisaje({ semilla, className }: { semilla: string; className?: string }) {
  let h = 0
  for (const c of semilla) h = (h * 31 + c.charCodeAt(0)) % 4
  const fondo = ['#EEF6FB', '#E8F1F8', '#F1F6FA', '#E6EFF6'][h]
  return (
    <svg className={className} viewBox="0 0 340 190" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="340" height="190" fill={fondo} />
      <path d="M0 190 L340 120 V190Z" fill="#073B68" opacity=".04" />
      <g transform="translate(170 92)">
        <path d="M0 46 C-12 30 -30 12 -30 -6 a30 30 0 0 1 60 0 C30 12 12 30 0 46Z" fill="#D3E3EF" />
        <circle cx="0" cy="-6" r="14" fill="none" stroke="#B9CFE0" strokeWidth="3" />
        <path d="M-14 -6 h28 M0 -20 v28" stroke="#B9CFE0" strokeWidth="2" />
        <path d="M-40 -18 A44 44 0 0 1 34 -36" fill="none" stroke="#FFC27A" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  )
}
