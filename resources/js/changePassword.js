import { getErrorMessage, sendRequest } from './api.js'
import './password_toggle.js'

const changePasswordForm = document.getElementById('changePasswordForm')
const changePasswordMessage = document.getElementById('changePasswordMessage')

if (changePasswordForm) {
  changePasswordForm.addEventListener('submit', async (event) => {
    event.preventDefault()
    const currentPassword = document.getElementById('currentPassword').value
    const newPassword = document.getElementById('newPassword').value

    try {
      const response = await sendRequest('/change-password', 'POST', {
        currentPassword,
        newPassword,
      })

      if (response.ok) {
        changePasswordMessage.textContent = 'Mot de passe changé avec succès'
        changePasswordForm.reset()
        changePasswordMessage.classList.remove('hidden')
        changePasswordMessage.classList.remove('text-red-600')
        changePasswordMessage.classList.add('text-green-600')
      } else {
        changePasswordMessage.textContent = await getErrorMessage(response)
        changePasswordMessage.classList.remove('hidden')
        changePasswordMessage.classList.remove('text-green-600')
        changePasswordMessage.classList.add('text-red-600')
      }
    } catch (error) {
      changePasswordMessage.textContent = 'Une erreur est survenue, veuillez réessayer'
      changePasswordMessage.classList.remove('hidden')
      changePasswordMessage.classList.add('text-red-600')
    }
  })
}
