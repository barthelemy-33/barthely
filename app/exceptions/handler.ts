import app from '@adonisjs/core/services/app'
import { type HttpContext, ExceptionHandler } from '@adonisjs/core/http'
import { errors as authErrors } from '@adonisjs/auth'
import { errors as coreErrors } from '@adonisjs/core'
import { errors as limiterErrors } from '@adonisjs/limiter'
import { errors as shieldErrors } from '@adonisjs/shield'
import type { StatusPageRange, StatusPageRenderer } from '@adonisjs/core/types/http'

interface ApiError {
  status?: number
  message: string
  messages?: { field: string; message: string }[] // erreurs de validation
}

export default class HttpExceptionHandler extends ExceptionHandler {
  /**
   * In debug mode, the exception handler will display verbose errors
   * with pretty printed stack traces.
   */
  protected debug = !app.inProduction

  /**
   * Status pages are used to display a custom HTML pages for certain error
   * codes. You might want to enable them in production only, but feel
   * free to enable them in development as well.
   */
  protected renderStatusPages = app.inProduction

  /**
   * Status pages is a collection of error code range and a callback
   * to return the HTML contents to send as a response.
   */
  protected statusPages: Record<StatusPageRange, StatusPageRenderer> = {
    '404': (error, { view }) => {
      return view.render('pages/errors/not_found', { error })
    },
    '500..599': (error, { view }) => {
      return view.render('pages/errors/server_error', { error })
    },
  }

  /**
   * The method is used for handling errors and returning
   * response to the client
   */
  async handle(error: unknown, ctx: HttpContext) {
    if (ctx.request.url().startsWith('/api/')) {
      return this.handleApiError(error, ctx)
    }

    // Par défaut, Shield redirige : fetch prendrait cette réponse pour un succès
    if (error instanceof shieldErrors.E_BAD_CSRF_TOKEN) {
      return ctx.response
        .status(403)
        .json({ message: 'La page a expiré, recharge-la puis réessaie' })
    }

    return super.handle(error, ctx)
  }

  // L'API répond toujours en JSON, avec un « message » lisible
  private handleApiError(error: unknown, { response }: HttpContext) {
    const { status = 500, message, messages } = error as ApiError
    response.status(status)

    if (status >= 500) {
      return response.json({ message: 'Une erreur est survenue, réessaie plus tard' })
    }
    if (error instanceof authErrors.E_UNAUTHORIZED_ACCESS) {
      return response.json({ message: "Clé d'API absente ou invalide" })
    }
    if (error instanceof coreErrors.E_ROUTE_NOT_FOUND) {
      return response.json({ message: "Cette adresse n'existe pas dans l'API" })
    }
    if (messages) {
      return response.json({ message: messages[0].message, errors: messages })
    }
    if (error instanceof limiterErrors.E_TOO_MANY_REQUESTS) {
      response.header('Retry-After', error.response.availableIn)
    }
    return response.json({ message })
  }

  /**
   * The method is used to report error to the logging service or
   * the a third party error monitoring service.
   *
   * @note You should not attempt to send a response from this method.
   */
  async report(error: unknown, ctx: HttpContext) {
    return super.report(error, ctx)
  }
}
