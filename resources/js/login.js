import { getErrorMessage, sendRequest } from './api.js'
import './password_toggle.js'

const loginForm = document.getElementById('loginForm')
const loginError = document.getElementById('loginError')

if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault()
    const email = document.getElementById('email').value
    const password = document.getElementById('password').value

    try {
      const response = await sendRequest('/login', 'POST', { email, password })
      // Bon mot de passe, mais adresse pas encore confirmée
      if (response.status === 403) {
        const data = await response.clone().json()
        if (data.verifyEmail) {
          window.location.href = '/verify-email'
          return
        }
      }
      if (!response.ok) {
        loginError.textContent =
          response.status === 401
            ? 'Email ou mot de passe incorrect'
            : await getErrorMessage(response)
        loginError.classList.remove('hidden')
        return
      }
      window.location.href = '/goToUrl'
    } catch (err) {
      loginError.textContent = 'Une erreur est survenue, veuillez réessayer'
      loginError.classList.remove('hidden')
    }
  })
}
