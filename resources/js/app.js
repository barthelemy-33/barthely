const form = document.getElementById('urlForm')

const errorMessage = document.getElementById('errorMessage')

const resultBox = document.getElementById('result')

const qrImage = document.getElementById('qrImage')

const shortUrlLink = document.getElementById('shortUrlLink')

const copyButton = document.getElementById('copyButton')

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  errorMessage.classList.add('hidden')
  resultBox.classList.add('hidden')
  const originalUrl = document.getElementById('originalUrl').value
  try {
    const response = await fetch('/urls', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        originalUrl: originalUrl,
      }),
    })
    if (!response.ok) {
      throw new Error('Une erreur est survenue')
    }
    const data = await response.json()
    qrImage.src = data.qrCode
    shortUrlLink.href = data.shortUrl
    shortUrlLink.textContent = data.shortUrl
    resultBox.classList.remove('hidden')
    form.reset()
  } catch (err) {
    errorMessage.textContent = 'Impossible de raccourcir ce lien. Vérifie l’URL et réessaie.'
    errorMessage.classList.remove('hidden')
  }
})

copyButton.addEventListener('click', () => {
  navigator.clipboard.writeText(shortUrlLink.href)
  copyButton.textContent = 'Copié !'
  setTimeout(() => {
    copyButton.textContent = 'Copier'
  }, 1500)
})
