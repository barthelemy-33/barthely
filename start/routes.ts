/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

const UrlsController = () => import('#controllers/urls_controller')
const AdminController = () => import('#controllers/admin_controller')
const AuthController = () => import('#controllers/auth_controller')
const EmailVerificationController = () => import('#controllers/email_verification_controller')
const ProfileController = () => import('#controllers/profile_controller')
const ApiKeysController = () => import('#controllers/api_keys_controller')
const ApiDocsController = () => import('#controllers/api/docs_controller')
const ApiLinksController = () => import('#controllers/api/links_controller')
const WebhooksController = () => import('#controllers/webhooks_controller')
const DashboardController = () => import('#controllers/dashboard_controller')
const QrDesignsController = () => import('#controllers/qr_designs_controller')
const GoogleAuthController = () => import('#controllers/google_auth_controller')
const ReportsController = () => import('#controllers/reports_controller')
import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'
import { hasContactEmail, siteOwner } from '../app/utils/site_owner.js'
import { accountThrottle, apiThrottle, createLinkThrottle, reportThrottle } from '#start/limiter'

// Un identifiant trop grand ferait échouer la base
const ID = /^\d{1,9}$/

// Accueil public. Une personne connectée va directement dans son compte
router.on('/').render('pages/landing').use(middleware.guest())

router.post('/register', [AuthController, 'register']).use(accountThrottle)
router.post('/login', [AuthController, 'login']).use(accountThrottle)
// guest : inutile de se connecter deux fois
router.on('/login').render('pages/login').use(middleware.guest())
router
  .post('/change-password', [AuthController, 'changePassword'])
  .use([middleware.auth(), accountThrottle])

router.on('/register').render('pages/register').use(middleware.guest())

router.get('/profile', [ProfileController, 'show']).use(middleware.auth())
router.put('/profile', [ProfileController, 'update']).use(middleware.auth())

// Clés d'API, gérées depuis le profil
router
  .group(() => {
    router.post('/', [ApiKeysController, 'store'])
    router.delete('/:id', [ApiKeysController, 'destroy']).where('id', ID)
  })
  .prefix('/api-keys')
  .use(middleware.auth())

// Webhooks : programmes à prévenir quand un lien change
router
  .group(() => {
    router.post('/', [WebhooksController, 'store'])
    router.post('/:id/test', [WebhooksController, 'test']).where('id', ID).use(accountThrottle)
    router.delete('/:id', [WebhooksController, 'destroy']).where('id', ID)
  })
  .prefix('/webhooks')
  .use(middleware.auth())

router.get('/forgot-password', async ({ view }) => {
  return view.render('pages/forgot_password')
})

router.get('/reset-password', async ({ view }) => {
  return view.render('pages/reset_password')
})

router.post('/forgot-password', [AuthController, 'forgotPassword']).use(accountThrottle)
router.post('/reset-password', [AuthController, 'resetPassword']).use(accountThrottle)

// Code envoyé par email après l'inscription
router.get('/verify-email', [EmailVerificationController, 'show']).use(middleware.guest())
router
  .group(() => {
    router.post('/verify-email', [EmailVerificationController, 'verify'])
    router.post('/verify-email/resend', [EmailVerificationController, 'resend'])
  })
  .use(accountThrottle)

// Connexion avec Google. silentAuth : un utilisateur connecté relie son compte
router
  .group(() => {
    router.get('/redirect', [GoogleAuthController, 'redirect'])
    router.get('/callback', [GoogleAuthController, 'callback'])
  })
  .prefix('/auth/google')
  .use([middleware.googleEnabled(), middleware.silentAuth()])

// Raccourcir un lien ne demande pas de compte
router.post('/urls', [UrlsController, 'store']).use([middleware.silentAuth(), createLinkThrottle])

router
  .post('/urls/whatsapp', [UrlsController, 'storeWhatsapp'])
  .use([middleware.silentAuth(), createLinkThrottle])

router
  .group(() => {
    router.post('/logout', [AuthController, 'logout'])
    router.get('/urls', [UrlsController, 'index'])
    router.put('/urls/:id', [UrlsController, 'update']).where('id', ID)
    router.put('/urls/:id/qr', [QrDesignsController, 'update']).where('id', ID)
    router.delete('/urls/:id', [UrlsController, 'destroy']).where('id', ID)
    router.get('/home', [DashboardController, 'home'])
    router.get('/links', [DashboardController, 'links'])
    router.get('/links/:id', [DashboardController, 'linkDetails']).where('id', ID)
    router.get('/qr-codes', [DashboardController, 'qrCodes'])
    router.get('/qr-codes/:id', [DashboardController, 'qrCodeDetails']).where('id', ID)
    router.get('/qr-codes/:id/personnaliser', [QrDesignsController, 'edit']).where('id', ID)
    router.get('/analytics', [DashboardController, 'analytics'])
    router.on('/goToUrl').redirectToPath('/links') // ancienne adresse
  })
  .use(middleware.auth())

router
  .group(() => {
    router.get('/', [AdminController, 'index'])
    router.get('/urls', [UrlsController, 'adminIndex'])
    router.post('/urls/:id/block', [AdminController, 'block']).where('id', ID)
    router.delete('/urls/:id/block', [AdminController, 'unblock']).where('id', ID)
    router.delete('/urls/:id/reports', [ReportsController, 'destroy']).where('id', ID)
  })
  .prefix('/admin')
  .use([middleware.auth(), middleware.role({ roles: ['administrateur'] })])

// Pages d'information, ouvertes à tous
const information = { owner: siteOwner, hasContactEmail }
router
  .group(() => {
    router.on('/confidentialite').render('pages/privacy', information)
    router.on('/conditions').render('pages/terms', information)
    router.on('/contact').render('pages/contact', information)
    router.get('/signaler', [ReportsController, 'create'])
    router.post('/signaler', [ReportsController, 'store']).use(reportThrottle)
  })
  .use(middleware.silentAuth())

router.get('/api', [ApiDocsController, 'show']).use(middleware.silentAuth())

// API publique : une clé remplace la session
router
  .group(() => {
    router.get('/links', [ApiLinksController, 'index'])
    router.post('/links', [ApiLinksController, 'store']).use(createLinkThrottle)
    router.get('/links/:id', [ApiLinksController, 'show']).where('id', ID)
    router.patch('/links/:id', [ApiLinksController, 'update']).where('id', ID)
    router.delete('/links/:id', [ApiLinksController, 'destroy']).where('id', ID)
    router.get('/links/:id/stats', [ApiLinksController, 'stats']).where('id', ID)
  })
  .prefix('/api/v1')
  .use([middleware.auth({ guards: ['api'] }), apiThrottle])

// Avant '/:code', sinon « health » serait pris pour un lien court
router.get('/health', ({ response }) => response.ok({ status: 'ok' }))

router.get('/:code', [UrlsController, 'redirect']).use(middleware.silentAuth())
router.post('/:code', [UrlsController, 'unlock']).use(middleware.silentAuth())
