/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

const UrlsController = () => import('#controllers/urls_controller')
const AuthController = () => import('#controllers/auth_controller')
import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'

// silentAuth : la page reste publique, mais le menu change si on est connecté
router.on('/').render('pages/home').use(middleware.silentAuth())

router.post('/register', [AuthController, 'register'])
router.post('/login', [AuthController, 'login'])
router.get('/login', async ({ view }) => {
  return view.render('pages/login')
})
router.post('/change-password', [AuthController, 'changePassword']).use(middleware.auth())

router.get('/register', async ({ view }) => {
  return view.render('pages/register')
})

router
  .get('/profile', async ({ view, auth }) => {
    const user = auth.user!
    return view.render('pages/profile', { user })
  })
  .use(middleware.auth())

router.get('/forgot-password', async ({ view }) => {
  return view.render('pages/forgot_password')
})

router.get('/reset-password', async ({ view }) => {
  return view.render('pages/reset_password')
})

router.post('/forgot-password', [AuthController, 'forgotPassword'])
router.post('/reset-password', [AuthController, 'resetPassword'])

// Raccourcir un lien ne demande pas de compte
router.post('/urls', [UrlsController, 'store']).use(middleware.silentAuth())

router
  .group(() => {
    router.post('/logout', [AuthController, 'logout'])
    router.get('/urls', [UrlsController, 'index'])
    router.put('/urls/:id', [UrlsController, 'update'])
    router.delete('/urls/:id', [UrlsController, 'destroy'])
    router.get('/goToUrl', [UrlsController, 'goToUrl'])
  })
  .use(middleware.auth())

router
  .get('/admin/urls', [UrlsController, 'adminIndex'])
  .use([middleware.auth(), middleware.role({ roles: ['administrateur'] })])

router.get('/:code', [UrlsController, 'redirect'])
