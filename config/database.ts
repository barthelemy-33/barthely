import env from '#start/env'
import { defineConfig } from '@adonisjs/lucid'

const dbConfig = defineConfig({
  connection: 'postgres',
  connections: {
    postgres: {
      client: 'pg',
      connection: {
        host: env.get('DB_HOST'),
        port: env.get('DB_PORT'),
        user: env.get('DB_USER'),
        password: env.get('DB_PASSWORD'),
        database: env.get('DB_DATABASE'),
        // Obligatoire chez Neon ; le certificat du serveur est vérifié
        ssl: env.get('DB_SSL', false) ? { rejectUnauthorized: true } : false,
      },
      // min 0 : les connexions inutilisées se ferment, la base peut se mettre en veille
      pool: { min: 0, max: 5 },
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
      },
      // Les modèles sont écrits à la main dans app/models
      schemaGeneration: { enabled: false },
    },
  },
})

export default dbConfig
