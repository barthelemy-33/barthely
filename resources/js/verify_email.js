import { getErrorMessage, sendRequest } from './api.js'
import { setupForm, showMessage } from './form.js'

const RESEND_SECONDS = 30

const form = document.getElementById('verifyEmailForm')
const code = document.getElementById('code')
const resendButton = document.getElementById('resendCode')
let lastTried = ''

setupForm(
  form,
  () => {
    lastTried = code.value
    return sendRequest('/verify-email', 'POST', { code: code.value })
  },
  () => {
    window.location.href = '/home'
  }
)

// Le sixième chiffre envoie le code, une seule fois
code.addEventListener('input', () => {
  const digits = code.value.replace(/\D/g, '').slice(0, 6)
  code.value = digits
  if (digits.length === 6 && digits !== lastTried) {
    form.requestSubmit()
  }
})

// Laisse à l'email le temps d'arriver avant d'en demander un autre
function waitBeforeResend() {
  let seconds = RESEND_SECONDS
  resendButton.disabled = true
  const update = () => {
    resendButton.textContent =
      seconds > 0 ? `Renvoyer un code dans ${seconds} s` : 'Renvoyer un code'
    if (seconds === 0) {
      resendButton.disabled = false
      clearInterval(timer)
    }
    seconds--
  }
  const timer = setInterval(update, 1000)
  update()
}

resendButton.addEventListener('click', async () => {
  resendButton.disabled = true
  try {
    const response = await sendRequest('/verify-email/resend', 'POST')
    if (response.ok) {
      code.value = ''
      lastTried = ''
      code.focus()
      showMessage(form, (await response.json()).message, 'success')
      waitBeforeResend()
      return
    }
    showMessage(form, await getErrorMessage(response))
  } catch (err) {
    showMessage(form, 'Une erreur est survenue, veuillez réessayer')
  }
  resendButton.disabled = false
})

waitBeforeResend()
