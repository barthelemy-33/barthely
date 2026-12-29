import { sendRequest } from './api.js'
import { setupForm } from './form.js'
import './password_meter.js'
import './password_toggle.js'

const token = new URLSearchParams(window.location.search).get('token')

function showPanel(id) {
  document.getElementById('resetPanel').classList.add('hidden')
  const panel = document.getElementById(id)
  panel.classList.remove('hidden')
  panel.focus()
}

// Adresse ouverte sans passer par l'email
if (!token) {
  showPanel('noTokenPanel')
}

setupForm(
  document.getElementById('resetPasswordForm'),
  () =>
    sendRequest('/reset-password', 'POST', {
      token,
      password: document.getElementById('newPasswordReset').value,
    }),
  () => showPanel('donePanel')
)
