import Encabezado from '@/components/Encabezado'
import Pie from '@/components/Pie'

export default function LayoutCuenta({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Encabezado />
      <main id="contenido" tabIndex={-1} className="banda" style={{ paddingTop: 32 }}>
        <div className="tarjeta" style={{ maxWidth: 560, margin: '0 auto', display: 'grid', gap: 18 }}>{children}</div>
      </main>
      <Pie />
    </>
  )
}
