import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'urls'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('qr_pattern', 20).notNullable().defaultTo('square')
      table.string('qr_corner', 20).notNullable().defaultTo('square')
      // null : même couleur que le code
      table.string('qr_corner_color', 7).nullable()
      table.string('qr_frame', 20).notNullable().defaultTo('none')
      table.string('qr_frame_text', 20).nullable()
      table.string('qr_frame_color', 7).notNullable().defaultTo('#000000')
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumns(
        'qr_pattern',
        'qr_corner',
        'qr_corner_color',
        'qr_frame',
        'qr_frame_text',
        'qr_frame_color'
      )
    })
  }
}
