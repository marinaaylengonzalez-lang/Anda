/** Datos estructurados (schema.org). El "<" se escapa para que el texto de la base no pueda cerrar la etiqueta. */
export default function JsonLd({ datos }: { datos: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datos).replace(/</g, '\\u003c') }} />
}
