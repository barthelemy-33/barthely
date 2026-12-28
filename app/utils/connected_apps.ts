import env from '#start/env'
import { uptimeEnabled } from '#services/uptime'
import { googleEnabled } from './google_enabled.js'

// Services extérieurs réellement branchés, d'après la configuration
export const connectedApps: string[] = [
  googleEnabled && 'Google',
  env.get('MAIL_MAILER') === 'brevo' && 'Brevo',
  uptimeEnabled && 'UptimeRobot',
].filter((name) => typeof name === 'string')
