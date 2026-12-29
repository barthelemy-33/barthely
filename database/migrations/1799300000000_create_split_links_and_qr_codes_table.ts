import { BaseSchema } from '@adonisjs/lucid/schema'

// Avant, chaque lien avait un QR code. Ceux qui ont été personnalisés ou scannés
// vont dans « QR codes » ; les autres restent dans « Liens ».
export default class extends BaseSchema {
  async up() {
    this.defer(async (db) => {
      await db.rawQuery(`
        UPDATE urls SET is_qr = true
        WHERE NOT is_qr AND (
          qr_logo IS NOT NULL
          OR lower(qr_color) <> '#000000'
          OR lower(qr_background) <> '#ffffff'
          OR EXISTS (SELECT 1 FROM url_clicks WHERE url_id = urls.id AND scans > 0)
        )`)
    })
  }

  // Rien à défaire : on ne sait plus lesquels ont changé, et aucune donnée n'est perdue
  async down() {}
}
