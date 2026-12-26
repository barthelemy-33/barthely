/*
|--------------------------------------------------------------------------
| Limiter file
|--------------------------------------------------------------------------
|
| Limites de requêtes, à attacher aux routes.
|
*/

import limiter from '@adonisjs/limiter/services/main'

const message = 'Trop de tentatives, réessaie un peu plus tard'

// Création de liens : par adresse IP sans compte, par utilisateur sinon
export const createLinkThrottle = limiter.define('create_link', ({ auth, request }) => {
  const user = auth.user
  return limiter
    .allowRequests(user ? 100 : 20)
    .every('1 hour')
    .usingKey(user ? `user_${user.id}` : `ip_${request.ip()}`)
    .limitExceeded((error) => error.setMessage(message))
})

// Connexion, inscription et mot de passe oublié : par adresse IP
export const accountThrottle = limiter.define('account', ({ request }) => {
  return limiter
    .allowRequests(20)
    .every('15 minutes')
    .usingKey(`ip_${request.ip()}`)
    .limitExceeded((error) => error.setMessage(message))
})
