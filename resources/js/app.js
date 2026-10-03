const form = document.getElementById('urlForm')
const errorMessage = document.getElementById('errorMessage')
const goToForm = document.getElementById('goToForm')
const deleteButtons = document.querySelectorAll('.delete-btn')
const editButtons = document.querySelectorAll('.edit-btn')
const editBox = document.getElementById('editBox')
const editId = document.getElementById('editId')
const editOriginalUrl = document.getElementById('editOriginalUrl')
const editShortUrl = document.getElementById('editShortUrl')
const cancelEdit = document.getElementById('cancelEdit')
const editForm = document.getElementById('editForm')
const burgerBtn = document.getElementById('burgerBtn')
const closeSidebar = document.getElementById('closeSidebar')
const sidebar = document.getElementById('sidebar')
const sidebarOverlay = document.getElementById('sidebarOverlay')

// Evenement qui va generer un shortCode et qrcode

if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    errorMessage.classList.add('hidden')
    const originalUrl = document.getElementById('originalUrl').value
    const shortUrl = document.getElementById('shortUrl').value
    try {
      const response = await fetch('/urls', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          originalUrl: originalUrl,
          shortUrl: shortUrl,
        }),
      })
      if (!response.ok) {
        throw new Error('Une erreur est survenue')
      }
      window.location.href = '/goToUrl'
    } catch (err) {
      errorMessage.textContent = 'Impossible de raccourcir ce lien. Vérifie l’URL et réessaie.'
      errorMessage.classList.remove('hidden')
    }
  })
}

// Fonction qui va servir de moteur de recherche sur l'app

if (goToForm) {
  goToForm.addEventListener('submit', (event) => {
    event.preventDefault()
    const keyWord = document.getElementById('keyword').value
    window.location.href = `/${keyWord}`
  })
}

// Fonction qui va supprimer un shortUrl

deleteButtons.forEach((button) => {
  button.addEventListener('click', async () => {
    const id = button.dataset.id
    const response = await fetch(`/urls/${id}`, {
      method: 'DELETE',
    })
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
    editBox.classList.remove('hidden')
  })
})

// Button annuler

if (cancelEdit) {
  cancelEdit.addEventListener('click', () => {
    editBox.classList.add('hidden')
  })
}

// Bouton enregister modification

if (editForm) {
  editForm.addEventListener('submit', async (event) => {
    event.preventDefault()

    const id = editId.value
    const originalUrl = editOriginalUrl.value
    const shortUrl = editShortUrl.value
    const response = await fetch(`/urls/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        originalUrl: originalUrl,
        shortUrl: shortUrl,
      }),
    })

    if (response.ok) {
      window.location.reload()
    }
  })
}

// evenement sur le bouton burger qui affiche la sidebar

if (burgerBtn) {
  burgerBtn.addEventListener('click', () => {
    sidebar.classList.remove('-translate-x-full')
    sidebarOverlay.classList.remove('hidden')
  })
}

// Evenement sur le bouton closesidebar qui ferme le sidebar

if (closeSidebar) {
  closeSidebar.addEventListener('click', () => {
    sidebar.classList.add('-translate-x-full')
    sidebarOverlay.classList.add('hidden')
  })
}

if (sidebarOverlay) {
  sidebarOverlay.addEventListener('click', () => {
    sidebar.classList.add('-translate-x-full')
    sidebarOverlay.classList.add('hidden')
  })
}

// bouton se deconnecter
const logoutBtnTop = document.getElementById('logoutBtnTop')

if (logoutBtnTop) {
  logoutBtnTop.addEventListener('click', async () => {
    const response = await fetch('/logout', { method: 'POST' })
    if (response.ok) {
      window.location.href = '/login'
    }
  })
}
