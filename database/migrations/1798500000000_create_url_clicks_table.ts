import { BaseSchema } from '@adonisjs/lucid/schema'

// Une ligne par lien et par jour : seulement un compteur, aucune donnée sur le visiteur
export default class extends BaseSchema {
  protected tableName = 'url_clicks'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table
        .integer('url_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('urls')
        .onDelete('CASCADE')
      table.date('day').notNullable()
      table.integer('clicks').unsigned().notNullable().defaultTo(0)
      table.primary(['url_id', 'day'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
