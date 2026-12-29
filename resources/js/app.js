import { getErrorMessage, sendRequest } from './api.js'
import './qr_code.js'
import { getTags, setTags } from './tags.js'

const form = document.getElementById('urlForm')
const errorMessage = document.getElementById('errorMessage')
const createdBox = document.getElementById('createdBox')
const createPanel = document.getElementById('createPanel')
const modeButtons = document.querySelectorAll('.mode-btn')
const deleteButtons = document.querySelectorAll('.delete-btn')
const editButtons = document.querySelectorAll('.edit-btn')
const editBox = document.getElementById('editBox')
const editId = document.getElementById('editId')
const editName = document.getElementById('editName')
const editOriginalUrl = document.getElementById('editOriginalUrl')
const editShortUrl = document.getElementById('editShortUrl')
const editExpiresOn = document.getElementById('editExpiresOn')
const clearExpiresOn = document.getElementById('clearExpiresOn')
const editPassword = document.getElementById('editPassword')
const editRemovePassword = document.getElementById('editRemovePassword')
const cancelEdit = document.getElementById('cancelEdit')
const editForm = document.getElementById('editForm')
const editError = document.getElementById('editError')

// Écrit « Copié ! » sur un bouton pendant 2 secondes

async function copyWithFeedback(button, copy) {
  const label = button.querySelector('[data-label]') ?? button
  button.dataset.text ??= label.textContent
  try {
    await copy()
    label.textContent = 'Copié !'
  } catch (err) {
    label.textContent = 'Échec de la copie'
  }
  setTimeout(() => {
    label.textContent = button.dataset.text
  }, 2000)
}

// Félicitations après la création d'un lien ou d'un QR code

const CONFETTI_COLORS = ['var(--color-primary)', 'var(--color-scan)', '#facc15', '#34d399']

function throwConfetti() {
  const pieces = Array.from({ length: 36 }, (_, index) => {
    const piece = document.createElement('span')
    piece.className = 'confetti'
    piece.style.left = `${Math.random() * 100}%`
    piece.style.background = CONFETTI_COLORS[index % CONFETTI_COLORS.length]
    piece.style.animationDelay = `${Math.random() * 400}ms`
    piece.style.setProperty('--turn', `${Math.random() * 720 - 360}deg`)
    return piece
  })
  document.getElementById('confetti').replaceChildren(...pieces)
}

function showCreated({ shortUrl, label, qrCode, detailsPath, isWhatsapp }) {
  const hasQr = Boolean(qrCode)
  // Un lien WhatsApp montre les deux : le lien et son QR code
  const hasLink = !hasQr || isWhatsapp
  let title = 'Ton lien est prêt !'
  if (isWhatsapp) {
    title = 'Ton lien WhatsApp est prêt !'
  } else if (hasQr) {
    title = 'Ton QR code est prêt !'
  }
  document.getElementById('createdTitle').textContent = title
  document.getElementById('createdLink').classList.toggle('hidden', !hasLink)
  document.getElementById('createdQr').classList.toggle('hidden', !hasQr)

  if (hasQr) {
    const image = document.getElementById('createdImage')
    image.src = qrCode
    image.alt = `QR code qui ouvre ${label}`
    const download = document.getElementById('createdDownload')
    download.href = qrCode
    download.download = `qr-${shortUrl.split('/').pop()}.png`
  }
  // L'avertissement du QR code propose déjà de créer un compte
  document.getElementById('createdRegister')?.classList.toggle('hidden', hasQr)
  if (hasLink) {
    const link = document.getElementById('createdUrl')
    link.href = shortUrl
    link.textContent = label
    document.getElementById('createdCopy').dataset.url = shortUrl
  }

  // Un visiteur sans compte n'a pas de page de détails
  if (detailsPath) {
    document.getElementById('createdDetails').href = detailsPath
    const customize = document.getElementById('createdCustomize')
    customize.href = `${detailsPath}/personnaliser`
    customize.classList.toggle('hidden', isWhatsapp)
  }

  form.reset()
  createdBox.showModal()
  throwConfetti()
}

if (createdBox) {
  document.getElementById('createdCopyImage').addEventListener('click', (event) => {
    copyWithFeedback(event.currentTarget, async () => {
      const image = fetch(document.getElementById('createdImage').src).then((res) => res.blob())
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })])
    })
  })

  // Dans le compte, les chiffres et les derniers ajouts ont changé
  createdBox.addEventListener('close', () => {
    if (createdBox.dataset.guest === 'false') {
      window.location.href = '/home'
    }
  })
}

// Onglets « Lien court », « QR code » et « WhatsApp »

const modes = {
  link: { title: 'Raccourcis un lien long', submit: 'Raccourcir le lien' },
  qr: { title: 'Crée un QR code', submit: 'Créer le QR code' },
  whatsapp: { title: 'Reçois des messages WhatsApp', submit: 'Créer le lien WhatsApp' },
}

modeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const mode = button.dataset.mode
    modeButtons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)))
    document.getElementById('formTitle').textContent = modes[mode].title
    document.getElementById('submitLabel').textContent = modes[mode].submit

    // Un champ caché mais obligatoire bloquerait l'envoi : on le désactive
    const isWhatsapp = mode === 'whatsapp'
    document.getElementById('originalUrlField').classList.toggle('hidden', isWhatsapp)
    document.getElementById('originalUrl').disabled = isWhatsapp
    document.getElementById('whatsappFields').classList.toggle('hidden', !isWhatsapp)
    document.getElementById('phone').disabled = !isWhatsapp

    // Un QR code n'a pas de code au choix
    document.getElementById('shortUrlField').classList.toggle('hidden', mode === 'qr')
    document.getElementById('shortUrl').value = ''
    errorMessage.classList.add('hidden')
  })
})

// « /home?creer=qr&url=…&titre=… » ouvre le bon onglet et remplit le formulaire

if (form) {
  const query = new URLSearchParams(window.location.search)
  const mode = query.get('creer')
  if (Object.hasOwn(modes, mode)) {
    document.querySelector(`.mode-btn[data-mode="${mode}"]`).click()
  }
  if (query.has('url')) {
    document.getElementById('originalUrl').value = query.get('url')
  }
  const title = document.getElementById('title')
  if (title && query.has('titre')) {
    title.value = query.get('titre')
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
    // Champ absent sans compte
    const title = document.getElementById('title')?.value
    const { mode } = document.querySelector('.mode-btn[aria-pressed="true"]').dataset
    let path = '/urls'
    let data = { originalUrl, shortUrl, isQr: mode === 'qr', title }
    if (mode === 'whatsapp') {
      path = '/urls/whatsapp'
      data = {
        phone: document.getElementById('phone').value,
        message: document.getElementById('message').value,
        shortUrl,
        title,
      }
    }
    const submitButton = form.querySelector('button[type="submit"]')
    submitButton.disabled = true
    try {
      const response = await sendRequest(path, 'POST', data)
      if (!response.ok) {
        errorMessage.textContent = await getErrorMessage(response)
        errorMessage.classList.remove('hidden')
        return
      }

      showCreated(await response.json())
    } catch (err) {
      errorMessage.textContent = 'Une erreur est survenue. Vérifie ta connexion et réessaie.'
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
  button.addEventListener('click', () =>
    copyWithFeedback(button, () => navigator.clipboard.writeText(button.dataset.url))
  )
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
    copyWithFeedback(shareButton, () => navigator.clipboard.writeText(url))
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
    editName.value = button.dataset.title
    setTags(JSON.parse(button.dataset.tags))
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
    const data = {
      title: editName.value,
      tags: getTags(),
      originalUrl,
      shortUrl,
      expiresOn: editExpiresOn.value,
    }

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

// Classer les signalements d'un lien
document.querySelectorAll('.close-reports-btn').forEach((button) => {
  button.addEventListener('click', async () => {
    const { id, shortUrl } = button.dataset
    if (
      !window.confirm(`Classer les signalements du lien « ${shortUrl} » ? Ils seront supprimés.`)
    ) {
      return
    }
    button.disabled = true
    try {
      const response = await sendRequest(`/admin/urls/${id}/reports`, 'DELETE')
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
// Menu burger des petits écrans

const menuButton = document.getElementById('menuButton')

if (menuButton) {
  const menu = document.getElementById('menu')
  const showMenu = (open) => {
    menuButton.setAttribute('aria-expanded', String(open))
    menu.classList.toggle('hidden', !open)
  }
  const isOpen = () => menuButton.getAttribute('aria-expanded') === 'true'

  menuButton.addEventListener('click', () => showMenu(!isOpen()))
  document.addEventListener('click', (event) => {
    if (isOpen() && !menu.contains(event.target) && !menuButton.contains(event.target)) {
      showMenu(false)
    }
  })
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) {
      showMenu(false)
      menuButton.focus()
    }
  })
}

const logoutBtnTop = document.getElementById('logoutBtnTop')

if (logoutBtnTop) {
  logoutBtnTop.addEventListener('click', async () => {
    const response = await sendRequest('/logout', 'POST')
    if (response.ok) {
      window.location.href = '/login'
    }
  })
}
