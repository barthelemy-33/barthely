// Jeton CSRF déposé par le serveur dans un cookie : il prouve que la requête
// vient bien de nos pages
function getCsrfToken() {
  const cookie = document.cookie.split('; ').find((item) => item.startsWith('XSRF-TOKEN='))
  return cookie ? cookie.slice('XSRF-TOKEN='.length) : ''
}

// Envoie une requête en JSON et demande une réponse en JSON.
// Sans l'en-tête Accept, le serveur répond aux erreurs par une redirection,
// et fetch la prend pour un succès.
export async function sendRequest(url, method, data) {
  const headers = { 'Accept': 'application/json', 'X-XSRF-TOKEN': getCsrfToken() }
  if (data) {
    headers['Content-Type'] = 'application/json'
  }

  const response = await fetch(url, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
  })

  // Session absente ou expirée : retour à la page de connexion
  if (response.status === 401 && url !== '/login') {
    window.location.href = '/login'
  }

  return response
}

// Récupère le message d'erreur du serveur, ou un message par défaut
export async function getErrorMessage(response) {
  const defaultMessage = 'Une erreur est survenue, veuillez réessayer'
  if (response.status >= 500) {
    return defaultMessage
  }
  const data = await response.json().catch(() => ({}))
  return data.message || data.errors?.[0]?.message || defaultMessage
}
