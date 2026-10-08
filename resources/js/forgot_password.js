const forgotPasswordForm = document.getElementById('forgotPasswordForm')
const forgotPasswordMessage = document.getElementById('forgotPasswordMessage')

if (forgotPasswordForm) {
  forgotPasswordForm.addEventListener('submit', async (event) => {
    event.preventDefault()
    const forgotEmail = document.getElementById('forgotEmail').value
    try {
      const response = await fetch('/forgot-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: forgotEmail,
        }),
      })
      if (response.ok) {
        forgotPasswordMessage.textContent =
          'Email envoyé avec succès, vérifiez votre boîte de réception'
        forgotPasswordMessage.classList.remove('hidden')
      }
    } catch (error) {
      forgotPasswordMessage.textContent = 'Une erreur est survenue, veuillez réessayer'
      forgotPasswordMessage.classList.remove('hidden')
    }
  })
}
