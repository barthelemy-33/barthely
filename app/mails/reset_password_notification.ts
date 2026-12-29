import { BaseMail } from '@adonisjs/mail'

export default class ResetPasswordNotification extends BaseMail {
  constructor(
    private email: string,
    private resetLink: string
  ) {
    super()
  }

  subject = 'Choisis un nouveau mot de passe'

  prepare() {
    this.message
      .to(this.email)
      .htmlView('emails/reset_password', { link: this.resetLink })
      // Version simple, pour les boîtes mail qui n'affichent pas le HTML
      .text(
        `Choisis un nouveau mot de passe pour ton compte Barthely :\n${this.resetLink}\n\nCe lien marche une seule fois et expire dans 1 heure.\nTu n'as rien demandé ? Ignore cet email.`
      )
  }
}
