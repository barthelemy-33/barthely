import { sendRequest } from './api.js'
import { setupForm } from './form.js'

const email = document.getElementById('forgotEmail')

setupForm(
  document.getElementById('forgotPasswordForm'),
  () => sendRequest('/forgot-password', 'POST', { email: email.value }),
  () => {
    document.getElementById('sentEmail').textContent = email.value
    document.getElementById('askPanel').classList.add('hidden')
    const panel = document.getElementById('sentPanel')
    panel.classList.remove('hidden')
    panel.focus()
  }
)
