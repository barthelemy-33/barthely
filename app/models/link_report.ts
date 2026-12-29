import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import type { DateTime } from 'luxon'
import Url from '#models/url'
import type { Reason } from '../utils/report_reasons.js'

export default class LinkReport extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare urlId: number

  @belongsTo(() => Url)
  declare url: BelongsTo<typeof Url>

  @column()
  declare reason: Reason

  @column()
  declare details: string | null

  @column()
  declare email: string | null // facultatif, effacé avec le signalement

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime
}
