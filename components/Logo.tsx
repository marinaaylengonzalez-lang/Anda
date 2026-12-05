import Link from 'next/link'

export default function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link className="logo" href={href} aria-label="ANDÁ, ir al inicio">
      <img src="/isotipo.svg" alt="" width={36} height={36} />
      ANDÁ
    </Link>
  )
}
