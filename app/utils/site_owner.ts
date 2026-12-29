// Informations publiques des pages Contact, Confidentialité et Conditions.
// Remplace chaque [À COMPLÉTER], puis fais relire ces pages avant le lancement.
export const siteOwner = {
  name: 'Barthelemy Nsiala',
  email: 'nsialabarthelemy@gmail.com',
  place: 'Kinshasa, République démocratique du Congo',
  law: 'droit de la République démocratique du Congo',
  minimumAge: '12 ans',
  updatedAt: '29 décembre 2026',
}

// Tant que l'email n'est pas rempli, il ne doit pas devenir un lien
export const hasContactEmail = siteOwner.email.includes('@')
