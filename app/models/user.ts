import { DateTime } from 'luxon'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { BaseModel, column } from '@adonisjs/lucid/orm'
import { DbAccessTokensProvider } from '@adonisjs/auth/access_tokens'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'

const AuthFinder = withAuthFinder(() => hash.use('scrypt'), {
  uids: ['email'],
  passwordColumnName: 'password',
})

export default class User extends compose(BaseModel, AuthFinder) {
  // Le préfixe aide à reconnaître une clé Barthely perdue dans un fichier
  static apiKeys = DbAccessTokensProvider.forModel(User, {
    table: 'api_keys',
    type: 'api_key',
    prefix: 'bly_',
    tokenSecretLength: 40,
  })

  @column({ isPrimary: true })
  declare id: number

  @column()
  declare fullName: string | null

  @column()
  declare username: string

  @column()
  declare email: string

  @column({ serializeAs: null })
  declare password: string | null // null : compte créé avec Google

  @column({ serializeAs: null })
  declare googleId: string | null

  @column()
  declare role: string

  @column({ serializeAs: null })
  declare resetToken: string | null

  @column.dateTime({ serializeAs: null })
  declare resetTokenExpiresAt: DateTime | null

  @column.dateTime({ serializeAs: null })
  declare emailVerifiedAt: DateTime | null // null : adresse pas encore confirmée

  @column({ serializeAs: null })
  declare emailCode: string | null // haché

  @column.dateTime({ serializeAs: null })
  declare emailCodeExpiresAt: DateTime | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime | null

  // L'adresse appartient bien à cette personne ; reste à enregistrer
  confirmEmail(): void {
    this.emailVerifiedAt ??= DateTime.now()
    this.emailCode = null
    this.emailCodeExpiresAt = null
  }
}
