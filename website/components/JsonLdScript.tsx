import type { JsonLdNode } from '@/lib/json-ld'

export function JsonLdScript({ graph }: { graph: JsonLdNode[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': graph,
        }),
      }}
    />
  )
}
