import { GUIDES } from '../navigateur'

export function Etapes({ guide }: { guide: keyof typeof GUIDES }) {
  return (
    <ol>
      {GUIDES[guide].etapes.map((etape) => (
        <li key={etape}>{etape}</li>
      ))}
    </ol>
  )
}
