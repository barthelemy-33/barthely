import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'urls'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      // Dernier jour où le lien marche, compris. Vide : il n'expire jamais
      table.date('expires_on').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('expires_on')
    })
  }
}
