// Force du mot de passe, affichée pendant la saisie. C'est un conseil : seul le minimum est exigé.
const LEVELS = [
  { label: 'Trop court', color: 'bg-red-600' },
  { label: 'Faible', color: 'bg-red-600' },
  { label: 'Correct', color: 'bg-amber-500' },
  { label: 'Solide', color: 'bg-green-600' },
]

// La longueur compte plus que les symboles
function getLevel(password) {
  if (password.length < 6) {
    return 0
  }
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z\d]/].filter((kind) => kind.test(password)).length
  if (new Set(password).size < 5) {
    return 1
  }
  if (password.length >= 14 || (password.length >= 10 && kinds >= 3)) {
    return 3
  }
  return password.length >= 10 || (password.length >= 8 && kinds >= 2) ? 2 : 1
}

document.querySelectorAll('.password-meter').forEach((meter) => {
  const input = document.getElementById(meter.dataset.target)
  const bars = meter.querySelectorAll('.meter-bar')
  const label = meter.querySelector('.meter-label')

  const update = () => {
    const level = getLevel(input.value)
    meter.classList.toggle('invisible', !input.value)
    label.textContent = LEVELS[level].label
    bars.forEach((bar, index) => {
      LEVELS.forEach(({ color }) => bar.classList.remove(color))
      bar.classList.toggle('bg-sand-5', index >= Math.max(level, 1))
      if (index < Math.max(level, 1)) {
        bar.classList.add(LEVELS[level].color)
      }
    })
  }
  input.addEventListener('input', update)
  input.form.addEventListener('reset', () => setTimeout(update))
})
