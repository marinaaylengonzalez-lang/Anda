/** Ilustraciones de marca (SVG propios). Ningún dibujo depende de imágenes externas. */

export function Simbolos() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <symbol id="hoja" viewBox="0 0 120 70"><path d="M2 62C24 18 64 2 118 4C104 44 66 74 2 62Z" fill="currentColor" /><path d="M6 60C40 42 74 24 112 8" stroke="rgba(255,255,255,.35)" strokeWidth="2.5" fill="none" /></symbol>
        <symbol id="mariposa" viewBox="0 0 80 60"><ellipse cx="22" cy="22" rx="20" ry="16" fill="#E3A65A" /><ellipse cx="58" cy="22" rx="20" ry="16" fill="#E3A65A" /><ellipse cx="26" cy="44" rx="12" ry="11" fill="#C9772E" /><ellipse cx="54" cy="44" rx="12" ry="11" fill="#C9772E" /><circle cx="20" cy="20" r="5" fill="#153A37" /><circle cx="60" cy="20" r="5" fill="#153A37" /><rect x="37" y="10" width="6" height="44" rx="3" fill="#153A37" /></symbol>
        <symbol id="nube" viewBox="0 0 120 50"><path d="M20 48a18 18 0 0 1 4-35 26 26 0 0 1 48-4 20 20 0 0 1 30 18 12 12 0 0 1-2 21Z" fill="currentColor" /></symbol>
      </defs>
    </svg>
  )
}

type Flot = { top?: string; left?: string; right?: string; bottom?: string; w: number; c?: string; v: number; frente?: boolean; tipo: 'hoja' | 'mariposa' | 'nube'; espejo?: boolean }
export function Flotantes({ lista }: { lista: Flot[] }) {
  return (
    <>
      {lista.map((f, i) => (
        <span key={i} className={`flota${f.frente ? ' frente' : ''}`} data-v={f.v}
          style={{ top: f.top, left: f.left, right: f.right, bottom: f.bottom, ['--w' as string]: `${f.w}px`, ['--c' as string]: f.c, transform: f.espejo ? 'scaleX(-1)' : undefined }}>
          <svg aria-hidden="true" viewBox={f.tipo === 'hoja' ? '0 0 120 70' : f.tipo === 'nube' ? '0 0 120 50' : '0 0 80 60'}><use href={`#${f.tipo}`} /></svg>
        </span>
      ))}
    </>
  )
}

export function Llave() {
  return (
    <svg className="objeto" viewBox="0 0 400 520" role="img" aria-label="Llave de habitación con llavero turquesa de ANDÁ" style={{ ['--ow' as string]: '400px' }}>
      <ellipse cx="205" cy="500" rx="120" ry="13" fill="rgba(0,0,0,.28)" />
      <circle cx="210" cy="74" r="36" fill="none" stroke="#C99A47" strokeWidth="10" />
      <g transform="rotate(24 280 110)">
        <circle cx="262" cy="96" r="34" fill="#C99A47" /><circle cx="262" cy="96" r="11" fill="#153A37" />
        <rect x="255" y="126" width="14" height="190" rx="6" fill="#C99A47" /><rect x="258" y="130" width="3" height="180" fill="#F1D392" />
        <path d="M269 250h24v14h-12v12h14v14h-26Z" fill="#B38636" />
      </g>
      <g transform="rotate(-7 200 290)">
        <rect x="104" y="112" width="196" height="330" rx="34" fill="#2E8F78" />
        <rect x="104" y="104" width="196" height="330" rx="34" fill="#43B99B" />
        <rect x="112" y="112" width="180" height="314" rx="28" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="2" />
        <circle cx="202" cy="150" r="15" fill="#153A37" />
        <text x="202" y="336" textAnchor="middle" fontWeight="900" fontSize="170" fill="#153A37" style={{ fontFamily: 'inherit' }}>A</text>
        <path d="M2 62C24 18 64 2 118 4C104 44 66 74 2 62Z" fill="#E3A65A" transform="translate(214 196) rotate(-30 60 35) scale(.42)" />
        <text x="202" y="392" textAnchor="middle" fontWeight="600" fontSize="20" fill="#153A37" style={{ fontFamily: 'inherit' }}>Habitación 7</text>
      </g>
    </svg>
  )
}

export function Montana() {
  return (
    <svg className="objeto" viewBox="0 0 480 420" role="img" aria-label="Cordillera nevada con un lago y bosque" style={{ ['--ow' as string]: '480px' }}>
      <ellipse cx="240" cy="404" rx="220" ry="14" fill="rgba(21,58,55,.3)" />
      <circle cx="350" cy="96" r="44" fill="#E3A65A" />
      <path d="M20 300L150 92l120 208Z" fill="#1F5C52" /><path d="M150 92l120 208H200Z" fill="#153A37" />
      <path d="M150 92l-34 54 18-8 16 14 14-12 22 8Z" fill="#FFFFFF" />
      <path d="M190 300L320 124l140 176Z" fill="#2E7C6C" /><path d="M320 124l140 176h-80Z" fill="#1F5C52" />
      <path d="M320 124l-30 40 16-6 14 12 14-10 20 6Z" fill="#FFFFFF" />
      <rect x="20" y="296" width="440" height="100" rx="14" fill="#2E8F78" />
      <path d="M40 316h400q-20 64-200 64T40 316Z" fill="#7FD3BE" />
      <g className="lago"><line x1="90" y1="334" x2="200" y2="334" /><line x1="230" y1="346" x2="380" y2="346" /><line x1="140" y1="360" x2="300" y2="360" /></g>
      <g fill="#153A37"><path d="M44 300l16-46 16 46Z" /><path d="M70 300l13-36 13 36Z" /><path d="M404 300l16-48 16 48Z" /><path d="M430 300l12-34 12 34Z" /></g>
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
      <path d="M70 186L222 60l152 126h-26L222 92 96 186Z" fill="#153A37" /><path d="M70 186L222 60l8 7L82 186Z" fill="#2E5E58" />
      <rect x="196" y="214" width="52" height="76" rx="4" fill="#5E3A1B" />
      <rect x="128" y="208" width="44" height="40" rx="4" fill="#F6D58E" /><rect x="272" y="208" width="44" height="40" rx="4" fill="#F6D58E" />
      <path d="M150 208v40M128 228h44M294 208v40M272 228h44" stroke="#B9773F" strokeWidth="3" />
      <path d="M206 140a16 16 0 0 1 32 0v14h-32Z" fill="#F6D58E" />
    </svg>
  )
}

/** Paisaje de reemplazo cuando el alojamiento todavía no subió foto. El tono sale del nombre. */
export function Paisaje({ semilla, className }: { semilla: string; className?: string }) {
  let h = 0
  for (const c of semilla) h = (h * 31 + c.charCodeAt(0)) % 360
  return (
    <svg className={className} viewBox="0 0 340 190" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="340" height="190" fill={`hsl(${h} 45% 82%)`} />
      <circle cx="262" cy="56" r="26" fill={`hsl(${h} 70% 92%)`} />
      <path d="M0 130 Q80 70 170 118 T340 100 V190 H0Z" fill={`hsl(${(h + 120) % 360} 32% 38%)`} />
      <path d="M0 160 Q110 120 210 150 T340 140 V190 H0Z" fill="#153A37" />
      <rect x="128" y="98" width="70" height="46" fill={`hsl(${h} 40% 52%)`} />
      <path d="M120 102 L163 72 L206 102Z" fill="#25332F" /><rect x="155" y="118" width="16" height="26" fill="#F6D58E" />
    </svg>
  )
}
