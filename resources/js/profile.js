import { sendRequest } from './api.js'

const logoutBtn = document.getElementById('logoutBtn')

if (logoutBtn) {
  logoutBtn.addEventListener('click', async () => {
    try {
      const response = await sendRequest('/logout', 'POST')
      if (response.ok) {
        window.location.href = '/login'
      }
    } catch (error) {}
  })
}
