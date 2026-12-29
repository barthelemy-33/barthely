import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'users'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.timestamp('email_verified_at').nullable()
      table.string('email_code').nullable()
      table.timestamp('email_code_expires_at').nullable()
    })

    // Les comptes créés avant cette vérification restent utilisables
    this.defer(async (db) => {
      await db.from(this.tableName).update({ email_verified_at: new Date() })
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('email_verified_at')
      table.dropColumn('email_code')
      table.dropColumn('email_code_expires_at')
    })
  }
}
