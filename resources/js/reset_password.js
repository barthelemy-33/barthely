import { getErrorMessage, sendRequest } from './api.js'
import './password_toggle.js'

const resetPasswordForm = document.getElementById('resetPasswordForm')
const resetPasswordMessage = document.getElementById('resetPasswordMessage')

if (resetPasswordForm) {
  resetPasswordForm.addEventListener('submit', async (event) => {
    event.preventDefault()
    const params = new URLSearchParams(window.location.search)
    const token = params.get('token')
    const newResetPassword = document.getElementById('newPasswordReset').value

    try {
      const response = await sendRequest('/reset-password', 'POST', {
        token,
        password: newResetPassword,
      })
      if (response.ok) {
        resetPasswordMessage.textContent =
          'Mot de passe modifié avec succès, redirection vers la connexion…'
        resetPasswordMessage.classList.remove('hidden')

        setTimeout(() => {
          window.location.href = '/login'
        }, 2000)
      } else {
        resetPasswordMessage.textContent = await getErrorMessage(response)
        resetPasswordMessage.classList.remove('hidden')
      }
    } catch (error) {
      resetPasswordMessage.textContent = 'Une erreur est survenue, veuillez réessayer'
      resetPasswordMessage.classList.remove('hidden')
    }
  })
}
