import { getErrorMessage, sendRequest } from './api.js'
import { setupForm, showMessage } from './form.js'

const profileForm = document.getElementById('profileForm')

setupForm(
  profileForm,
  () => sendRequest('/profile', 'PUT', { fullName: document.getElementById('fullName').value }),
  async (response) => {
    const { fullName } = await response.json()
    document.getElementById('profileName').textContent = fullName
    showMessage(profileForm, 'Nom enregistré', 'success')
  }
)

// Formulaire qui crée un secret, montré une seule fois
function setupSecretForm({ formId, errorId, resultId, path, readData, readSecret }) {
  const form = document.getElementById(formId)
  const error = document.getElementById(errorId)
  const result = document.getElementById(resultId)
  if (!form) {
    return
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    error.classList.add('hidden')
    const button = form.querySelector('button[type="submit"]')
    button.disabled = true
    try {
      const response = await sendRequest(path, 'POST', readData())
      if (response.ok) {
        const secret = readSecret(await response.json())
        result.querySelector('.secret').textContent = secret
        result.querySelector('.copy-btn').dataset.url = secret
        result.classList.remove('hidden')
        form.classList.add('hidden')
        return
      }
      error.textContent = await getErrorMessage(response)
      error.classList.remove('hidden')
    } catch (err) {
      error.textContent = 'Une erreur est survenue, veuillez réessayer'
      error.classList.remove('hidden')
    } finally {
      button.disabled = false
    }
  })

  result.querySelector('.secret-done').addEventListener('click', () => window.location.reload())
}

setupSecretForm({
  formId: 'apiKeyForm',
  errorId: 'apiKeyError',
  resultId: 'apiKeyResult',
  path: '/api-keys',
  readData: () => ({ name: document.getElementById('apiKeyName').value }),
  readSecret: ({ key }) => key,
})

setupSecretForm({
  formId: 'webhookForm',
  errorId: 'webhookError',
  resultId: 'webhookSecret',
  path: '/webhooks',
  readData: () => ({ url: document.getElementById('webhookUrl').value }),
  readSecret: ({ secret }) => secret,
})

// Envoie un message d'essai et affiche la réponse du programme

document.querySelectorAll('.test-btn').forEach((button) => {
  button.addEventListener('click', async () => {
    const result = button.closest('li').querySelector('.webhook-result')
    button.disabled = true
    result.textContent = 'Envoi en cours…'
    try {
      const response = await sendRequest(button.dataset.path, 'POST')
      if (response.ok) {
        const { ok, message } = await response.json()
        result.textContent = `${ok ? 'Message reçu' : 'Échec'} : ${message}`
      } else {
        result.textContent = await getErrorMessage(response)
      }
    } catch (err) {
      result.textContent = 'Une erreur est survenue, veuillez réessayer'
    }
    button.disabled = false
  })
})

// Boutons « Supprimer » du profil

document.querySelectorAll('.remove-btn').forEach((button) => {
  button.addEventListener('click', async () => {
    if (!window.confirm(button.dataset.question)) {
      return
    }
    const response = await sendRequest(button.dataset.path, 'DELETE')
    if (response.ok) {
      window.location.reload()
    } else {
      window.alert(await getErrorMessage(response))
    }
  })
})
