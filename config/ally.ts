import env from '#start/env'
import { defineConfig, services } from '@adonisjs/ally'
import { appUrl } from '../app/utils/app_url.js'

const allyConfig = defineConfig({
  google: services.google({
    clientId: env.get('GOOGLE_CLIENT_ID', ''),
    clientSecret: env.get('GOOGLE_CLIENT_SECRET', ''),
    callbackUrl: appUrl('auth/google/callback'),
    // Laisse choisir le compte, même si un seul est connecté dans le navigateur
    prompt: 'select_account',
  }),
})

export default allyConfig

declare module '@adonisjs/ally/types' {
  interface SocialProviders extends InferSocialProviders<typeof allyConfig> {}
}
