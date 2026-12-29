// Informations publiques des pages Contact, Confidentialité et Conditions.
// Remplace chaque [À COMPLÉTER], puis fais relire ces pages avant le lancement.
export const siteOwner = {
  name: '[À COMPLÉTER : nom du responsable]',
  email: '[À COMPLÉTER : email de contact]',
  place: '[À COMPLÉTER : ville et pays]',
  law: '[À COMPLÉTER : droit applicable]',
  minimumAge: '[À COMPLÉTER : âge minimum]',
  updatedAt: '29 décembre 2026',
}

// Tant que l'email n'est pas rempli, il ne doit pas devenir un lien
export const hasContactEmail = siteOwner.email.includes('@')
