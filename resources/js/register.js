const registerForm = document.getElementById('registerForm')
const registerError = document.getElementById('registerError')

if (registerForm) {
  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault()
    const name = document.getElementById('name').value
    const username = document.getElementById('username').value
    const email = document.getElementById('email').value
    const password = document.getElementById('password').value
    const confirmPassword = document.getElementById('confirmPassword').value

    if (password !== confirmPassword) {
      registerError.textContent = 'Mot de passe est different de confirme password'
      registerError.classList.remove('hidden')
      return
    }
    try {
      const response = await fetch('/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fullName: name,
          username: username,
          email: email,
          password: password,
        }),
      })

      if (!response.ok) {
        throw new Error('Une erreur est survenue')
      }
      window.location.href = '/goToUrl'
    } catch (error) {
      registerError.textContent = 'Email ou mot de passe incorrect'
      registerError.classList.remove('hidden')
    }
  })
}
