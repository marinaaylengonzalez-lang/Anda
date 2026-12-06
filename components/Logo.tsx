import Link from 'next/link'

/** Logo maestro de RentalMundo. `negativo` para fondos oscuros (panel, pie). */
export default function Logo({ href = '/', negativo = false }: { href?: string; negativo?: boolean }) {
  return (
    <Link className="logo" href={href} aria-label="RentalMundo, ir al inicio">
      <img src={negativo ? '/logo-negativo.png' : '/logo.png'} alt="RentalMundo" width={1485} height={399} />
    </Link>
  )
}
