import { getErrorMessage, sendRequest } from './api.js'
import './qr_code.js'

const form = document.getElementById('urlForm')
const errorMessage = document.getElementById('errorMessage')
const result = document.getElementById('result')
const createPanel = document.getElementById('createPanel')
const modeButtons = document.querySelectorAll('.mode-btn')
const deleteButtons = document.querySelectorAll('.delete-btn')
const editButtons = document.querySelectorAll('.edit-btn')
const editBox = document.getElementById('editBox')
const editId = document.getElementById('editId')
const editOriginalUrl = document.getElementById('editOriginalUrl')
const editShortUrl = document.getElementById('editShortUrl')
const editExpiresOn = document.getElementById('editExpiresOn')
const clearExpiresOn = document.getElementById('clearExpiresOn')
const editPassword = document.getElementById('editPassword')
const editRemovePassword = document.getElementById('editRemovePassword')
const cancelEdit = document.getElementById('cancelEdit')
const editForm = document.getElementById('editForm')
const editError = document.getElementById('editError')

// Affiche le lien court et son QR code sur la page d'accueil

function showResult({ shortUrl, label, qrCode }) {
  const link = document.getElementById('shortUrlLink')
  link.href = shortUrl
  link.textContent = label

  const qrImage = document.getElementById('qrImage')
  const copyButton = document.getElementById('copyButton')
  const isQr = Boolean(qrCode)
  document.getElementById('resultTitle').textContent = isQr
    ? 'Ton QR code est prêt'
    : 'Ton lien est prêt'
  qrImage.classList.toggle('hidden', !isQr)
  copyButton.classList.toggle('hidden', isQr)

  copyButton.dataset.url = shortUrl

  const download = document.getElementById('qrDownload')
  download.classList.toggle('hidden', !isQr)
  if (isQr) {
    qrImage.src = qrCode
    qrImage.alt = `QR code qui ouvre ${label}`
    download.href = qrCode
    download.download = `qr-${shortUrl.split('/').pop()}.png`
  }

  form.reset()
  createPanel.classList.add('hidden')
  result.classList.replace('hidden', 'flex')
  result.focus()
}

// Revient au formulaire après un résultat

function showForm() {
  result.classList.replace('flex', 'hidden')
  createPanel.classList.remove('hidden')
}

if (result) {
  document.getElementById('newLinkButton').addEventListener('click', () => {
    showForm()
    document.getElementById('originalUrl').focus()
  })
}

// Onglets "Lien court" et "QR code"

const modes = {
  link: { title: 'Raccourcis un lien long', submit: 'Raccourcir le lien' },
  qr: { title: 'Crée un QR code', submit: 'Créer le QR code' },
}

modeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const mode = button.dataset.mode
    modeButtons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)))
    document.getElementById('formTitle').textContent = modes[mode].title
    document.getElementById('submitLabel').textContent = modes[mode].submit

    // Le code au choix ne concerne que les liens courts
    document.getElementById('shortUrlField').classList.toggle('hidden', mode === 'qr')
    document.getElementById('shortUrl').value = ''
    errorMessage.classList.add('hidden')
    showForm()
  })
})

// « /home?creer=qr&url=… » ouvre l'onglet QR code et remplit l'adresse

if (form) {
  const query = new URLSearchParams(window.location.search)
  if (query.get('creer') === 'qr') {
    document.querySelector('.mode-btn[data-mode="qr"]').click()
  }
  if (query.has('url')) {
    document.getElementById('originalUrl').value = query.get('url')
  }
}

// Bouton flottant : choisit l'onglet et ramène au formulaire

const quickStart = document.getElementById('quickStart')

if (quickStart) {
  document.querySelectorAll('.start-btn').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelector(`.mode-btn[data-mode="${button.dataset.start}"]`).click()
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      createPanel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })
      document.getElementById('originalUrl').focus({ preventScroll: true })
    })
  })

  // Visible seulement quand ni le formulaire ni le pied de page ne sont à l'écran
  const onScreen = new Set()
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        onScreen.add(entry.target)
      } else {
        onScreen.delete(entry.target)
      }
    })
    const hide = onScreen.size > 0
    quickStart.classList.toggle('invisible', hide)
    quickStart.classList.toggle('opacity-0', hide)
    quickStart.classList.toggle('translate-y-4', hide)
  })
  observer.observe(createPanel.parentElement)
  observer.observe(document.querySelector('footer'))
}

// Evenement qui va generer un shortCode et qrcode

if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    errorMessage.classList.add('hidden')
    const originalUrl = document.getElementById('originalUrl').value
    const shortUrl = document.getElementById('shortUrl').value
    const isQr =
      document.querySelector('.mode-btn[data-mode="qr"]').getAttribute('aria-pressed') === 'true'
    const submitButton = form.querySelector('button[type="submit"]')
    submitButton.disabled = true
    try {
      const response = await sendRequest('/urls', 'POST', { originalUrl, shortUrl, isQr })
      if (!response.ok) {
        errorMessage.textContent = await getErrorMessage(response)
        errorMessage.classList.remove('hidden')
        return
      }

      // Connecté : le lien est dans l'historique. Sans compte : on l'affiche ici.
      if (result.dataset.guest === 'true') {
        showResult(await response.json())
      } else {
        window.location.href = isQr ? '/qr-codes' : '/links'
      }
    } catch (err) {
      errorMessage.textContent = 'Impossible de raccourcir ce lien. Vérifie l’URL et réessaie.'
      errorMessage.classList.remove('hidden')
    } finally {
      submitButton.disabled = false
    }
  })
}

// Changer le tri de « Mes liens » recharge la liste tout de suite

const sortSelect = document.getElementById('sortSelect')

if (sortSelect) {
  sortSelect.addEventListener('change', () => sortSelect.form.requestSubmit())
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

// Partager : menu du téléphone, ou copie du lien si le navigateur n'en a pas

const shareButton = document.getElementById('shareButton')

if (shareButton) {
  shareButton.addEventListener('click', async () => {
    const { url } = shareButton.dataset
    if (navigator.share) {
      // Fermer le menu sans partager n'est pas une erreur
      await navigator.share({ url }).catch(() => {})
      return
    }
    const label = document.getElementById('shareLabel')
    try {
      await navigator.clipboard.writeText(url)
      label.textContent = 'Lien copié !'
    } catch (err) {
      label.textContent = 'Échec de la copie'
    }
    setTimeout(() => {
      label.textContent = 'Partager'
    }, 2000)
  })
}

// Fonction qui va supprimer un shortUrl

deleteButtons.forEach((button) => {
  button.addEventListener('click', async () => {
    if (!window.confirm(button.dataset.question)) {
      return
    }
    const id = button.dataset.id
    const response = await sendRequest(`/urls/${id}`, 'DELETE')
    if (response.ok) {
      // La page de détails n'existe plus : on revient à la liste
      if (button.dataset.next) {
        window.location.href = button.dataset.next
      } else {
        window.location.reload()
      }
    }
  })
})

// « Retirer la date » : visible seulement quand une date est choisie

function showClearExpiresOn() {
  clearExpiresOn.classList.toggle('hidden', !editExpiresOn.value)
}

if (clearExpiresOn) {
  editExpiresOn.addEventListener('input', showClearExpiresOn)
  clearExpiresOn.addEventListener('click', () => {
    editExpiresOn.value = ''
    showClearExpiresOn()
    editExpiresOn.focus()
  })
}

// Fonction qui va modifier un shortUrl

editButtons.forEach((button) => {
  button.addEventListener('click', () => {
    editId.value = button.dataset.id
    editOriginalUrl.value = button.dataset.originalUrl
    editShortUrl.value = button.dataset.shortUrl
    editExpiresOn.value = button.dataset.expiresOn
    showClearExpiresOn()

    // Le mot de passe actuel est haché : on ne peut pas l'afficher
    const isProtected = button.dataset.protected === 'true'
    editPassword.value = ''
    editPassword.disabled = false
    editRemovePassword.checked = false
    document.getElementById('editPasswordHint').textContent = isProtected
      ? 'Laisse vide pour garder le mot de passe actuel.'
      : 'Il sera demandé avant d’ouvrir le lien (4 caractères minimum).'
    const removeField = document.getElementById('removePasswordField')
    removeField.classList.toggle('hidden', !isProtected)
    removeField.classList.toggle('flex', isProtected)
    editError.classList.add('hidden')
    editBox.showModal()
  })
})

// « Retirer le mot de passe » désactive le champ du nouveau

if (editRemovePassword) {
  editRemovePassword.addEventListener('change', () => {
    editPassword.disabled = editRemovePassword.checked
  })
}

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
    const data = { originalUrl, shortUrl, expiresOn: editExpiresOn.value }

    // Absent : le serveur garde le mot de passe actuel. Vide : il le retire.
    if (editRemovePassword.checked) {
      data.password = ''
    } else if (editPassword.value) {
      data.password = editPassword.value
    }
    const response = await sendRequest(`/urls/${id}`, 'PUT', data)

    if (response.ok) {
      window.location.reload()
    } else {
      editError.textContent = await getErrorMessage(response)
      editError.classList.remove('hidden')
    }
  })
}

// Page d'administration : bloquer ou débloquer un lien

document.querySelectorAll('.block-btn').forEach((button) => {
  button.addEventListener('click', async () => {
    const { id, shortUrl, blocked } = button.dataset
    const unblock = blocked === 'true'
    const question = unblock
      ? `Débloquer le lien « ${shortUrl} » ? Il ouvrira de nouveau son site.`
      : `Bloquer le lien « ${shortUrl} » ? Il n'ouvrira plus son site.`
    if (!window.confirm(question)) {
      return
    }
    button.disabled = true
    try {
      const response = await sendRequest(`/admin/urls/${id}/block`, unblock ? 'DELETE' : 'POST')
      if (response.ok) {
        window.location.reload()
        return
      }
      window.alert(await getErrorMessage(response))
    } catch (err) {
      window.alert('Une erreur est survenue, veuillez réessayer')
    }
    button.disabled = false
  })
})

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
