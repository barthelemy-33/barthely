import db from '@adonisjs/lucid/services/db'

export const MAX_TAGS = 5
export const TAG_LENGTH = 30

export type TagCount = { name: string; count: number }

// Étiquettes d'une personne, par ordre alphabétique ; « isQr » limite aux liens ou aux QR codes
export const getUserTags = async (userId: number, isQr?: boolean): Promise<TagCount[]> => {
  const query = db
    .from('urls')
    .joinRaw('cross join unnest(tags) as tag')
    .where('user_id', userId)
    .select('tag as name')
    .select(db.raw('count(*)::int as count'))
    .groupBy('tag')
    .orderByRaw('lower(tag), tag')
  if (isQr !== undefined) {
    query.where('is_qr', isQr)
  }
  return query
}

// « école » devient « École » si cette étiquette existe déjà : pas de doublons
export const matchTags = async (userId: number, names: string[]): Promise<string[]> => {
  if (names.length === 0) {
    return []
  }
  const existing = await getUserTags(userId)
  const known = new Map(existing.map(({ name }) => [name.toLowerCase(), name]))
  const tags = new Map<string, string>()
  for (const name of names) {
    const key = name.toLowerCase()
    if (!tags.has(key)) {
      tags.set(key, known.get(key) ?? name)
    }
  }
  return [...tags.values()]
}
