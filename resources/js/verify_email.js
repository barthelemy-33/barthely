import { getErrorMessage, sendRequest } from './api.js'

const form = document.getElementById('verifyEmailForm')
const error = document.getElementById('verifyEmailError')
const message = document.getElementById('verifyEmailMessage')
const resendButton = document.getElementById('resendCode')

// Affiche un seul des deux textes à la fois
function show(element, text) {
  error.classList.add('hidden')
  message.classList.add('hidden')
  element.textContent = text
  element.classList.remove('hidden')
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  try {
    const response = await sendRequest('/verify-email', 'POST', {
      code: document.getElementById('code').value,
    })
    if (response.ok) {
      window.location.href = '/goToUrl'
      return
    }
    show(error, await getErrorMessage(response))
  } catch (err) {
    show(error, 'Une erreur est survenue, veuillez réessayer')
  }
})

resendButton.addEventListener('click', async () => {
  resendButton.disabled = true
  try {
    const response = await sendRequest('/verify-email/resend', 'POST')
    if (response.ok) {
      show(message, (await response.json()).message)
    } else {
      show(error, await getErrorMessage(response))
    }
  } catch (err) {
    show(error, 'Une erreur est survenue, veuillez réessayer')
  }
  resendButton.disabled = false
})
