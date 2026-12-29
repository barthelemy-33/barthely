// Formulaires de compte : envoi, bouton occupé et message d'erreur ou de succès
import { getErrorMessage } from './api.js'

const COLORS = {
  error: 'border-red-300 bg-red-50 text-red-800',
  success: 'border-green-300 bg-green-50 text-green-800',
}

export function showMessage(form, text, type = 'error') {
  const message = form.querySelector('.form-message')
  message.textContent = text
  for (const [name, classes] of Object.entries(COLORS)) {
    classes.split(' ').forEach((item) => message.classList.toggle(item, name === type))
  }
  message.classList.toggle('hidden', !text)
}

// « send » envoie la requête ; « onSuccess » reçoit la réponse si elle est bonne
export function setupForm(form, send, onSuccess) {
  if (!form) {
    return
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    // Évite deux envois si on clique deux fois
    if (form.ariaBusy === 'true') {
      return
    }
    form.ariaBusy = 'true'
    showMessage(form, '')
    try {
      const response = await send()
      if (response.ok) {
        await onSuccess(response)
      } else {
        showMessage(form, await getErrorMessage(response))
      }
    } catch (err) {
      showMessage(form, 'Une erreur est survenue, veuillez réessayer')
    }
    form.ariaBusy = 'false'
  })
}
