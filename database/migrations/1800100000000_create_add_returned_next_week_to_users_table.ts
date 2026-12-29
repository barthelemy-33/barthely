import { BaseSchema } from '@adonisjs/lucid/schema'

// Vrai si la personne est revenue entre 7 et 14 jours après son inscription.
// Les comptes plus anciens restent à null : on ne sait pas s'ils sont revenus.
export default class extends BaseSchema {
  async up() {
    this.schema.raw('ALTER TABLE users ADD COLUMN returned_next_week boolean')
    this.schema.raw(
      `UPDATE users SET returned_next_week = false WHERE created_at > now() - interval '7 days'`
    )
    this.schema.raw('ALTER TABLE users ALTER COLUMN returned_next_week SET DEFAULT false')
  }

  async down() {
    this.schema.raw('ALTER TABLE users DROP COLUMN returned_next_week')
  }
}
