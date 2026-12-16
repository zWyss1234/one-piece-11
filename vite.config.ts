import profiles from './data/personnages.json' with { type: 'json' }
import { portrait } from './src/core/portrait.ts'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Liste des fichiers du site (asset-manifest.json) : le service worker les met tous en cache à
 * l'installation, pour que tous les modes marchent hors ligne, pas seulement ceux déjà ouverts.
 * La version (empreinte des noms de fichiers) change à chaque mise à jour du jeu.
 */
function assetManifest(): Plugin {
  return {
    name: 'op11-asset-manifest',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'))
      let h = 0
      for (const f of files.sort()) for (let i = 0; i < f.length; i++) h = (Math.imul(h, 31) + f.charCodeAt(i)) | 0
      this.emitFile({ type: 'asset', fileName: 'asset-manifest.json', source: JSON.stringify({ version: (h >>> 0).toString(36), files }) })
    },
  }
}

// base './' : chemins relatifs, pour que le site marche sous zwyss1234.github.io/one-piece-11/
export default defineConfig({
  base: './',
  // Seule la ligne traduite part dans le jeu, sans embarquer les fiches détaillées.
  define: {
    __PORTRAITS__: JSON.stringify(Object.fromEntries(profiles.map(p => [p.id, portrait(p)]))),
  },
  plugins: [react(), assetManifest()],
  build: {
    rolldownOptions: {
      output: {
        // Fichiers séparés pour React et la base de personnages : ils changent rarement,
        // le navigateur les garde en cache d'une mise à jour du jeu à l'autre.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'personnages', test: /src[\\/]data[\\/]/ },
          ],
        },
      },
    },
  },
})
