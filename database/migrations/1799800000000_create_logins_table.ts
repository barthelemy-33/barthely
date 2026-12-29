import { BaseSchema } from '@adonisjs/lucid/schema'

// Connexions en cours : supprimer une ligne déconnecte vraiment l'appareil
export default class extends BaseSchema {
  protected tableName = 'logins'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table
        .integer('user_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
        .index()
      table.timestamp('expires_at').notNullable().index()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
