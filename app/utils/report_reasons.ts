export const REASONS = {
  scam: 'Arnaque ou faux site',
  virus: 'Virus ou fichier dangereux',
  adult: 'Contenu sexuel ou choquant',
  illegal: 'Contenu illégal',
  other: 'Autre raison',
}

export type Reason = keyof typeof REASONS
export const REASON_IDS = Object.keys(REASONS) as Reason[]
