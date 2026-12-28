// Régénère les icônes de l'app : npm run icons
import sharp from 'sharp'

const android = (taille, nom) =>
  sharp('icones/android.svg', { density: 144 }).resize(taille).png().toFile(`public/${nom}`)

await android(192, 'icone-192.png')
await android(512, 'icone-512.png')

// Sur iPhone il n'y a pas de badge : la pelote reste centrée.
const logo = await sharp('public/logo.svg', { density: 144 })
  .resize(210)
  .extract({ left: 15, top: 11, width: 180, height: 180 })
  .toBuffer()
await sharp({ create: { width: 180, height: 180, channels: 3, background: '#174a43' } })
  .composite([{ input: logo }])
  .png()
  .toFile('public/apple-touch-icon-180x180.png')
