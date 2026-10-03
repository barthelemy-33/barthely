const loginForm = document.getElementById('loginForm')
const loginError = document.getElementById('loginError')

if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault()
    const email = document.getElementById('email').value
    const password = document.getElementById('password').value

    try {
      const response = await fetch('/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email,
          password: password,
        }),
      })
      if (!response.ok) {
        throw new Error('Une erreur est survenue')
      }
      window.location.href = '/goToUrl'
    } catch (err) {
      loginError.textContent = 'Email ou mot de passe incorrect'
      loginError.classList.remove('hidden')
    }
  })
}
