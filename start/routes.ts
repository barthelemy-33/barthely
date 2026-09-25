/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

const UrlsController = () => import('#controllers/urls_controller')
import router from '@adonisjs/core/services/router'

router.on('/').render('pages/home')

router.post('/urls', [UrlsController, 'store'])
router.get('/urls', [UrlsController, 'index'])
router.get('/:code', [UrlsController, 'redirect'])
