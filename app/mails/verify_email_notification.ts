import { BaseMail } from '@adonisjs/mail'
import { CODE_MINUTES } from '#services/email_verification'

export default class VerifyEmailNotification extends BaseMail {
  constructor(
    private email: string,
    private code: string
  ) {
    super()
  }

  subject = 'Ton code Barthely'

  prepare() {
    this.message
      .to(this.email)
      .htmlView('emails/verify_email', { code: this.code, minutes: CODE_MINUTES })
      // Version simple, pour les boîtes mail qui n'affichent pas le HTML
      .text(
        `Ton code Barthely : ${this.code}\n\nIl expire dans ${CODE_MINUTES} minutes. Ne le donne à personne.\nTu n'as pas créé de compte ? Ignore cet email.`
      )
  }
}
