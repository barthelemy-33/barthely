import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('url_clicks', (table) => {
      // Parmi les visites (« clicks »), celles qui viennent d'un QR code scanné
      table.integer('scans').unsigned().notNullable().defaultTo(0)
    })
    this.schema.alterTable('urls', (table) => {
      // Vrai si le lien a été créé avec l'onglet « QR code » de l'accueil
      table.boolean('is_qr').notNullable().defaultTo(false)
    })
  }

  async down() {
    this.schema.alterTable('urls', (table) => {
      table.dropColumn('is_qr')
    })
    this.schema.alterTable('url_clicks', (table) => {
      table.dropColumn('scans')
    })
  }
}
