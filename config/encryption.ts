import env from '#start/env'
import { defineConfig, drivers } from '@adonisjs/core/encryption'

// « legacy » : même format qu'avec AdonisJS 6, les sessions déjà ouvertes restent valables
export default defineConfig({
  default: 'legacy',
  list: {
    legacy: drivers.legacy({ keys: [env.get('APP_KEY')] }),
  },
})
