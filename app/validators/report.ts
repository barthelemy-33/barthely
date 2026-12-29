import vine from '@vinejs/vine'
import { REASON_IDS } from '../utils/report_reasons.js'

export const reportValidator = vine.compile(
  vine.object({
    link: vine.string().trim().maxLength(2048),
    reason: vine.enum(REASON_IDS),
    details: vine.string().trim().maxLength(500).nullable().optional(),
    email: vine.string().trim().email().maxLength(254).nullable().optional(),
  })
)
