import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'link_reports'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('url_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('urls')
        .onDelete('CASCADE')
        .index()
      table.string('reason', 20).notNullable()
      table.string('details', 500).nullable()
      table.string('email', 254).nullable()
      table.timestamp('created_at').notNullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
