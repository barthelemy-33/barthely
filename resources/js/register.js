import { getErrorMessage, sendRequest } from './api.js'
import './password_toggle.js'

const registerForm = document.getElementById('registerForm')
const registerError = document.getElementById('registerError')

if (registerForm) {
  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault()
    const name = document.getElementById('name').value
    const username = document.getElementById('username').value
    const email = document.getElementById('email').value
    const password = document.getElementById('password').value
    const confirmPassword = document.getElementById('confirmPassword').value

    if (password !== confirmPassword) {
      registerError.textContent = 'Les deux mots de passe sont différents'
      registerError.classList.remove('hidden')
      return
    }
    try {
      const response = await sendRequest('/register', 'POST', {
        fullName: name,
        username,
        email,
        password,
      })

      if (!response.ok) {
        registerError.textContent = await getErrorMessage(response)
        registerError.classList.remove('hidden')
        return
      }
      window.location.href = '/verify-email'
    } catch (error) {
      registerError.textContent = 'Une erreur est survenue, veuillez réessayer'
      registerError.classList.remove('hidden')
    }
  })
}
