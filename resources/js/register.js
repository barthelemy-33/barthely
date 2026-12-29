import { sendRequest } from './api.js'
import { setupForm } from './form.js'
import './password_meter.js'
import './password_toggle.js'

const password = document.getElementById('password')
const confirmPassword = document.getElementById('confirmPassword')

// Le navigateur montre ce message près du champ et bloque l'envoi
function checkPasswords() {
  const isDifferent = confirmPassword.value !== '' && confirmPassword.value !== password.value
  confirmPassword.setCustomValidity(isDifferent ? 'Les deux mots de passe sont différents' : '')
}

password.addEventListener('input', checkPasswords)
confirmPassword.addEventListener('input', checkPasswords)

setupForm(
  document.getElementById('registerForm'),
  () =>
    sendRequest('/register', 'POST', {
      fullName: document.getElementById('name').value,
      email: document.getElementById('email').value,
      password: password.value,
    }),
  () => {
    window.location.href = '/verify-email'
  }
)
