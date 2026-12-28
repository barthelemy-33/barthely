import env from '#start/env'
import { defineConfig, transports } from '@adonisjs/mail'

// Mieux vaut un arrêt au démarrage que des emails perdus sans bruit
const required =
  env.get('MAIL_MAILER') === 'brevo'
    ? (['BREVO_API_KEY'] as const)
    : (['SMTP_HOST', 'SMTP_PORT', 'SMTP_USERNAME', 'SMTP_PASSWORD'] as const)
for (const name of required) {
  if (!env.get(name)) {
    throw new Error(`${name} est obligatoire quand MAIL_MAILER=${env.get('MAIL_MAILER')}`)
  }
}

const mailConfig = defineConfig({
  default: env.get('MAIL_MAILER'),

  /**
   * The mailers object can be used to configure multiple mailers
   * each using a different transport or same transport with different
   * options.
   */
  from: {
    address: env.get('MAIL_FROM_ADDRESS'),
    name: env.get('MAIL_FROM_NAME'),
  },

  /**
   * The mailers object can be used to configure multiple mailers
   * each using a different transport or same transport with different
   * options.
   */
  mailers: {
    /**
     * Envoi par HTTPS : marche même quand l'hébergeur bloque les ports SMTP
     */
    brevo: transports.brevo({
      key: env.get('BREVO_API_KEY', ''),
      baseUrl: 'https://api.brevo.com/v3',
    }),

    smtp: transports.smtp({
      host: env.get('SMTP_HOST', ''),
      port: env.get('SMTP_PORT'),
      auth: {
        type: 'login',
        user: env.get('SMTP_USERNAME', ''),
        pass: env.get('SMTP_PASSWORD', ''),
      },
    }),
  },
})

export default mailConfig

declare module '@adonisjs/mail/types' {
  export interface MailersList extends InferMailers<typeof mailConfig> {}
}
