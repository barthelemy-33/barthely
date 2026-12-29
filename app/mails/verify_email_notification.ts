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
    this.message.to(this.email).html(`
        <p>Voici ton code pour confirmer ton adresse email sur Barthely :</p>
        <p style="font-size: 32px; font-weight: bold; letter-spacing: 6px">${this.code}</p>
        <p>Il expire dans ${CODE_MINUTES} minutes. Ne le donne à personne.</p>
        <p>Si tu n'as pas créé de compte, ignore cet email.</p>
      `)
  }
}
