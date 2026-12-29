import { defineConfig } from '@adonisjs/static'

/**
 * Configuration options to tweak the static files middleware.
 * The complete set of options are documented on the
 * official documentation website.
 *
 * https://docs.adonisjs.com/guides/static-assets
 */
const staticServerConfig = defineConfig({
  enabled: true,
  etag: true,
  lastModified: true,
  dotFiles: 'ignore',

  // Sur un réseau lent, redemander chaque fichier à chaque page coûte cher.
  // Images et icônes : gardées un jour.
  maxAge: '1d',
  // Fichiers de Vite : leur nom change avec leur contenu, donc gardés un an.
  headers: (path) => {
    if (path.includes('/public/assets/')) {
      return { 'Cache-Control': 'public, max-age=31536000, immutable' }
    }
    return {}
  },
})

export default staticServerConfig
