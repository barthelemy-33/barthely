import { assert } from '@japa/assert'
import { apiClient } from '@japa/api-client'
import app from '@adonisjs/core/services/app'
import type { Config } from '@japa/runner/types'
import { pluginAdonisJS } from '@japa/plugin-adonisjs'
import testUtils from '@adonisjs/core/services/test_utils'
import { authApiClient } from '@adonisjs/auth/plugins/api_client'
import { shieldApiClient } from '@adonisjs/shield/plugins/api_client'
import { sessionApiClient } from '@adonisjs/session/plugins/api_client'
import { SessionGuard } from '@adonisjs/auth/session'
import env from '#start/env'
import { createLogin, LOGIN_KEY } from '#services/logins'

// « loginAs » crée aussi la connexion en base, comme une vraie connexion
const authenticateAsClient = SessionGuard.prototype.authenticateAsClient
SessionGuard.prototype.authenticateAsClient = async function (user) {
  const { session } = await authenticateAsClient.call(this, user)
  const loginId = await createLogin(Number(session![this.sessionKeyName]))
  return { session: { ...session, [LOGIN_KEY]: loginId } }
}

/**
 * This file is imported by the "bin/test.ts" entrypoint file
 */

/**
 * Configure Japa plugins in the plugins array.
 * Learn more - https://japa.dev/docs/runner-config#plugins-optional
 */
export const plugins: Config['plugins'] = [
  assert(),
  apiClient(),
  pluginAdonisJS(app),
  sessionApiClient(app),
  shieldApiClient(),
  authApiClient(app),
]

/**
 * Configure lifecycle function to run before and after all the
 * tests.
 *
 * The setup functions are executed before all the tests
 * The teardown functions are executed after all the tests
 */
export const runnerHooks: Required<Pick<Config, 'setup' | 'teardown'>> = {
  setup: [
    // Les tests ne doivent jamais toucher à la vraie base de données
    () => {
      if (!env.get('DB_DATABASE').endsWith('_test')) {
        throw new Error('DB_DATABASE doit finir par "_test" pour lancer les tests')
      }
    },
    () => testUtils.db().migrate(),
  ],
  teardown: [],
}

/**
 * Configure suites by tapping into the test suite instance.
 * Learn more - https://japa.dev/docs/test-suites#lifecycle-hooks
 */
export const configureSuite: Config['configureSuite'] = (suite) => {
  if (['browser', 'functional', 'e2e'].includes(suite.name)) {
    return suite.setup(() => testUtils.httpServer().start())
  }
}
