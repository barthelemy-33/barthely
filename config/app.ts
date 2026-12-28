import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { defineConfig } from '@adonisjs/core/http'

/**
 * The configuration settings used by the HTTP server
 */
const proxyHops = env.get('TRUST_PROXY_HOPS', 0)

export const http = defineConfig({
  /**
   * Derrière un proxy, l'adresse IP du visiteur est dans X-Forwarded-For.
   * On ne fait confiance qu'au nombre de proxys indiqué, sinon un visiteur
   * pourrait inventer son adresse.
   */
  trustProxy: (_address: string, distance: number) => distance < proxyHops,

  generateRequestId: true,
  allowMethodSpoofing: false,

  /**
   * Enabling async local storage will let you access HTTP context
   * from anywhere inside your application.
   */
  useAsyncLocalStorage: false,

  /**
   * Manage cookies configuration. The settings for the session id cookie are
   * defined inside the "config/session.ts" file.
   */
  cookie: {
    domain: '',
    path: '/',
    maxAge: '2h',
    httpOnly: true,
    secure: app.inProduction,
    sameSite: 'lax',
  },
})
