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

// API : par utilisateur, toutes clés confondues
export const apiThrottle = limiter.define('api', ({ auth }) => {
  return limiter
    .allowRequests(60)
    .every('1 minute')
    .usingKey(`user_${auth.user!.id}`)
    .limitExceeded((error) => error.setMessage('Trop de requêtes, réessaie dans une minute'))
})

// Mot de passe d'un lien : 10 erreurs par lien et par adresse IP
export const linkPasswordLimiter = limiter.use({ requests: 10, duration: '15 minutes' })

// Code de vérification de l'email : 5 erreurs par code, 5 envois par heure et par compte
export const emailCodeLimiter = limiter.use({ requests: 5, duration: '15 minutes' })
export const sendCodeLimiter = limiter.use({ requests: 5, duration: '1 hour' })

// Mot de passe oublié : par adresse email, qu'elle ait un compte ou non
export const forgotPasswordLimiter = limiter.use({ requests: 3, duration: '1 hour' })

// Signalements : par adresse IP
export const reportThrottle = limiter.define('report', ({ request }) => {
  return limiter
    .allowRequests(5)
    .every('1 hour')
    .usingKey(`ip_${request.ip()}`)
    .limitExceeded((error) => error.setMessage('Trop de signalements, réessaie dans une heure'))
})

// Connexion, inscription et mot de passe oublié : par adresse IP
export const accountThrottle = limiter.define('account', ({ request }) => {
  return limiter
    .allowRequests(20)
    .every('15 minutes')
    .usingKey(`ip_${request.ip()}`)
    .limitExceeded((error) => error.setMessage(message))
})
