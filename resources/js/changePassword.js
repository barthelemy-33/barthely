import { sendRequest } from './api.js'
import { setupForm, showMessage } from './form.js'
import './password_meter.js'
import './password_toggle.js'

const form = document.getElementById('changePasswordForm')

setupForm(
  form,
  () =>
    sendRequest('/change-password', 'POST', {
      currentPassword: document.getElementById('currentPassword').value,
      newPassword: document.getElementById('newPassword').value,
    }),
  () => {
    form.reset()
    showMessage(form, 'Mot de passe changé avec succès', 'success')
  }
)
