// Étiquettes dans la fenêtre « Modifier »
const MAX_TAGS = 5

const field = document.getElementById('editTagsField')
const input = document.getElementById('editTag')
const list = document.getElementById('editTags')
const status = document.getElementById('editTagsStatus')
let tags = []

const isSame = (one, two) => one.toLowerCase() === two.toLowerCase()

function render() {
  const items = tags.map((tag) => {
    const item = document.createElement('li')
    item.className =
      'flex max-w-full items-center gap-1 rounded-full bg-primary-soft py-1 pr-1 pl-3 text-sm text-primary-dark'
    const name = document.createElement('span')
    name.className = 'truncate'
    name.textContent = tag
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.textContent = '×'
    remove.className = 'size-6 shrink-0 rounded-full text-lg leading-none hover:bg-white'
    remove.setAttribute('aria-label', `Retirer ${tag}`)
    remove.addEventListener('click', () => {
      tags = tags.filter((other) => other !== tag)
      render()
      status.textContent = `« ${tag} » retirée`
      input.focus()
    })
    item.append(name, remove)
    return item
  })
  list.replaceChildren(...items)
  list.classList.toggle('hidden', tags.length === 0)
  input.disabled = tags.length >= MAX_TAGS
  field.querySelectorAll('.tag-suggestion').forEach((button) => {
    button.classList.toggle(
      'hidden',
      input.disabled || tags.some((tag) => isSame(tag, button.dataset.tag))
    )
  })
}

function addTag(value) {
  const tag = value.trim().replace(/\s+/g, ' ')
  if (tag && tags.length < MAX_TAGS && !tags.some((other) => isSame(other, tag))) {
    tags.push(tag)
    status.textContent = `« ${tag} » ajoutée`
  }
  input.value = ''
  render()
}

export function setTags(names) {
  tags = [...names]
  input.value = ''
  status.textContent = ''
  render()
}

// Un nom tapé sans appuyer sur Entrée compte aussi
export function getTags() {
  addTag(input.value)
  return tags
}

if (input) {
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addTag(input.value)
    }
  })
  field.querySelectorAll('.tag-suggestion').forEach((button) => {
    button.addEventListener('click', () => {
      addTag(button.dataset.tag)
      if (!input.disabled) {
        input.focus()
      }
    })
  })
}
