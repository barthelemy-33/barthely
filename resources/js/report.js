import { sendRequest } from './api.js'
import { setupForm } from './form.js'

const field = (id) => document.getElementById(id).value

setupForm(
  document.getElementById('reportForm'),
  () =>
    sendRequest('/signaler', 'POST', {
      link: field('link'),
      reason: field('reason'),
      details: field('details'),
      email: field('email'),
    }),
  () => {
    document.getElementById('reportPanel').classList.add('hidden')
    const panel = document.getElementById('thanksPanel')
    panel.classList.remove('hidden')
    panel.focus()
  }
)
