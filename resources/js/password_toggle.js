// Bouton en forme d'œil : affiche ou masque le mot de passe saisi

document.querySelectorAll('.password-toggle').forEach((button) => {
  const input = document.getElementById(button.dataset.target)

  button.addEventListener('click', () => {
    const show = input.type === 'password'
    input.type = show ? 'text' : 'password'
    button.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe')
    button.querySelector('.eye-open').classList.toggle('hidden', show)
    button.querySelector('.eye-closed').classList.toggle('hidden', !show)
  })
})
