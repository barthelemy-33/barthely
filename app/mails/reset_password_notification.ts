import { BaseMail } from '@adonisjs/mail'

export default class ResetPasswordNotification extends BaseMail {
  constructor(
    private email: string,
    private resetLink: string
  ) {
    super()
  }

  subject = 'Réinitialisation de votre mot de passe'

  prepare() {
    this.message.to(this.email).html(`
        <p>Vous avez demandé à réinitialiser votre mot de passe.</p>
        <p><a href="${this.resetLink}">Cliquez ici pour choisir un nouveau mot de passe</a></p>
        <p>Ce lien expire dans 1 heure. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>
      `)
  }
}
