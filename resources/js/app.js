import { getErrorMessage, sendRequest } from './api.js'

const form = document.getElementById('urlForm')
const errorMessage = document.getElementById('errorMessage')
const result = document.getElementById('result')
const deleteButtons = document.querySelectorAll('.delete-btn')
const editButtons = document.querySelectorAll('.edit-btn')
const editBox = document.getElementById('editBox')
const editId = document.getElementById('editId')
const editOriginalUrl = document.getElementById('editOriginalUrl')
const editShortUrl = document.getElementById('editShortUrl')
const cancelEdit = document.getElementById('cancelEdit')
const editForm = document.getElementById('editForm')
const editError = document.getElementById('editError')

// Affiche le lien court et son QR code sur la page d'accueil

function showResult({ shortUrl, qrCode }) {
  const link = document.getElementById('shortUrlLink')
  link.href = shortUrl
  link.textContent = shortUrl
  document.getElementById('qrImage').src = qrCode
  document.getElementById('copyButton').dataset.url = shortUrl

  const download = document.getElementById('qrDownload')
  download.href = qrCode
  download.download = `qr-${shortUrl.split('/').pop()}.png`

  document.getElementById('guestHint').classList.add('hidden')
  form.reset()
  result.classList.remove('hidden')
  result.focus()
}

// Evenement qui va generer un shortCode et qrcode

if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    errorMessage.classList.add('hidden')
    const originalUrl = document.getElementById('originalUrl').value
    const shortUrl = document.getElementById('shortUrl').value
    try {
      const response = await sendRequest('/urls', 'POST', { originalUrl, shortUrl })
      if (!response.ok) {
        errorMessage.textContent = await getErrorMessage(response)
        errorMessage.classList.remove('hidden')
        return
      }

      // Connecté : le lien est dans l'historique. Sans compte : on l'affiche ici.
      if (result) {
        showResult(await response.json())
      } else {
        window.location.href = '/goToUrl'
      }
    } catch (err) {
      errorMessage.textContent = 'Impossible de raccourcir ce lien. Vérifie l’URL et réessaie.'
      errorMessage.classList.remove('hidden')
    }
  })
}

// Boutons qui copient un lien court

document.querySelectorAll('.copy-btn').forEach((button) => {
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.url)
      button.textContent = 'Copié !'
    } catch (err) {
      button.textContent = 'Échec de la copie'
    }
    setTimeout(() => {
      button.textContent = 'Copier'
    }, 2000)
  })
})

// Fonction qui va supprimer un shortUrl

deleteButtons.forEach((button) => {
  button.addEventListener('click', async () => {
    if (!window.confirm(`Supprimer le lien « ${button.dataset.shortUrl} » ?`)) {
      return
    }
    const id = button.dataset.id
    const response = await sendRequest(`/urls/${id}`, 'DELETE')
    if (response.ok) {
      window.location.reload()
    }
  })
})

// Fonction qui va modifier un shortUrl

editButtons.forEach((button) => {
  button.addEventListener('click', () => {
    editId.value = button.dataset.id
    editOriginalUrl.value = button.dataset.originalUrl
    editShortUrl.value = button.dataset.shortUrl
    editError.classList.add('hidden')
    editBox.showModal()
  })
})

// Button annuler

if (cancelEdit) {
  cancelEdit.addEventListener('click', () => {
    editBox.close()
  })
}

// Bouton enregister modification

if (editForm) {
  editForm.addEventListener('submit', async (event) => {
    event.preventDefault()

    const id = editId.value
    const originalUrl = editOriginalUrl.value
    const shortUrl = editShortUrl.value
    const response = await sendRequest(`/urls/${id}`, 'PUT', { originalUrl, shortUrl })

    if (response.ok) {
      window.location.reload()
    } else {
      editError.textContent = await getErrorMessage(response)
      editError.classList.remove('hidden')
    }
  })
}

// bouton se deconnecter
const logoutBtnTop = document.getElementById('logoutBtnTop')

if (logoutBtnTop) {
  logoutBtnTop.addEventListener('click', async () => {
    const response = await sendRequest('/logout', 'POST')
    if (response.ok) {
      window.location.href = '/login'
    }
  })
}
