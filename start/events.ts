/*
|--------------------------------------------------------------------------
| Events file
|--------------------------------------------------------------------------
|
| Les emails partent en arrière-plan : sans cet écouteur, un échec d'envoi
| passerait inaperçu.
|
*/

import emitter from '@adonisjs/core/services/emitter'
import logger from '@adonisjs/core/services/logger'

emitter.on('queued:mail:error', ({ error }) => {
  logger.error({ err: error }, "Échec de l'envoi d'un email")
})
