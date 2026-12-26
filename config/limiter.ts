import { defineConfig, stores } from '@adonisjs/limiter'

/**
 * Les compteurs sont gardés en mémoire : c'est suffisant pour un seul serveur.
 * Ils repartent de zéro à chaque redémarrage.
 */
const limiterConfig = defineConfig({
  default: 'memory',
  stores: {
    memory: stores.memory({}),
  },
})

export default limiterConfig

declare module '@adonisjs/limiter/types' {
  export interface LimitersList extends InferLimiters<typeof limiterConfig> {}
}
