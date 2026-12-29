import { BaseSchema } from '@adonisjs/lucid/schema'

// D'où viennent les visites : seulement des compteurs par jour, aucune donnée sur le visiteur
export default class extends BaseSchema {
  protected tableName = 'url_origins'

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
      // « kind » : device (appareil) ou source ; « name » : mobile, facebook…
      table.string('kind', 10).notNullable()
      table.string('name', 20).notNullable()
      table.integer('visits').unsigned().notNullable().defaultTo(0)
      table.primary(['url_id', 'day', 'kind', 'name'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
