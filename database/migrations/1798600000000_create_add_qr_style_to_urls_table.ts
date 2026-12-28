import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'urls'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('qr_color', 7).notNullable().defaultTo('#000000')
      table.string('qr_background', 7).notNullable().defaultTo('#ffffff')
      // Petite image PNG en base64 : le disque de Render gratuit s'efface à chaque démarrage
      table.text('qr_logo').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumns('qr_color', 'qr_background', 'qr_logo')
    })
  }
}
