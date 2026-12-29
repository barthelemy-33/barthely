import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import type { QrStyle } from '../utils/qr_svg.js'

// Les dates suivent l'heure de Kinshasa
export const TIME_ZONE = 'Africa/Kinshasa'

export default class Url extends BaseModel {
  @column({ isPrimary: true })
  declare id: number
  @column()
  declare originalUrl: string

  @column()
  declare shortUrl: string

  @column()
  declare title: string | null // null : on affiche le nom du site

  @column()
  declare tags: string[]

  @column()
  declare userId: number | null // null : lien créé sans compte

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @column()
  declare isQr: boolean // créé avec l'onglet « QR code »

  @column()
  declare qrColor: string

  @column()
  declare qrBackground: string

  @column({ serializeAs: null })
  declare qrLogo: string | null

  @column()
  declare qrPattern: QrStyle['pattern']

  @column()
  declare qrCorner: QrStyle['corner']

  @column()
  declare qrCornerColor: string | null // null : comme le code

  @column()
  declare qrFrame: QrStyle['frame']

  @column()
  declare qrFrameText: string | null // null : texte par défaut

  @column()
  declare qrFrameColor: string

  @column({ serializeAs: null })
  declare password: string | null // haché ; null : lien ouvert à tous

  @column.date()
  declare expiresOn: DateTime | null // dernier jour où le lien marche

  @column.dateTime()
  declare blockedAt: DateTime | null // rempli : lien bloqué par un administrateur

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  // Le lien marche encore pendant tout le dernier jour
  get isExpired(): boolean {
    const today = DateTime.now().setZone(TIME_ZONE).toISODate()!
    return Boolean(this.expiresOn) && this.expiresOn!.toISODate()! < today
  }
}
