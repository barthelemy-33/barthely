import { BaseSchema } from '@adonisjs/lucid/schema'

// Codes qui ont déjà servi : un QR code imprimé ne doit jamais ouvrir le site d'un inconnu.
// Le déclencheur s'exécute aussi quand un compte est supprimé (CASCADE) ou une ligne effacée
// à la main. Seul le code est gardé, sans rien sur la personne.
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('retired_codes', (table) => {
      table.string('code').primary()
      table.timestamp('retired_at').notNullable().defaultTo(this.now())
    })
    this.schema.raw(`
      CREATE FUNCTION retire_short_code() RETURNS trigger AS $$
      BEGIN
        INSERT INTO retired_codes (code) VALUES (OLD.short_url) ON CONFLICT DO NOTHING;
        RETURN NULL;
      END;
      $$ LANGUAGE plpgsql
    `)
    this.schema.raw(`
      CREATE TRIGGER urls_code_deleted AFTER DELETE ON urls
      FOR EACH ROW EXECUTE FUNCTION retire_short_code()
    `)
    this.schema.raw(`
      CREATE TRIGGER urls_code_changed AFTER UPDATE OF short_url ON urls
      FOR EACH ROW WHEN (OLD.short_url IS DISTINCT FROM NEW.short_url)
      EXECUTE FUNCTION retire_short_code()
    `)
  }

  async down() {
    this.schema.raw('DROP TRIGGER urls_code_changed ON urls')
    this.schema.raw('DROP TRIGGER urls_code_deleted ON urls')
    this.schema.raw('DROP FUNCTION retire_short_code()')
    this.schema.dropTable('retired_codes')
  }
}
