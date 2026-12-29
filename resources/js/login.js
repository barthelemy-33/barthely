import { sendRequest } from './api.js'
import { setupForm } from './form.js'
import './password_toggle.js'

setupForm(
  document.getElementById('loginForm'),
  async () => {
    const response = await sendRequest('/login', 'POST', {
      email: document.getElementById('email').value,
      password: document.getElementById('password').value,
    })
    // Bon mot de passe, mais adresse pas encore confirmée
    if (response.status === 403) {
      const data = await response.clone().json()
      if (data.verifyEmail) {
        window.location.href = '/verify-email'
      }
    }
    return response
  },
  () => {
    window.location.href = '/home'
  }
)
