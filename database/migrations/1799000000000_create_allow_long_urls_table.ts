import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'urls'

  // La longueur est limitée par le validateur, pas par la base
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.text('original_url').notNullable().alter()
    })
  }

  // Échoue s'il reste une adresse de plus de 255 caractères : on n'en coupe aucune
  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('original_url').notNullable().alter()
    })
  }
}
