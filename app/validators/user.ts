import vine from '@vinejs/vine'

// 100 : la colonne accepte 255 caractères, mais un nom si long casserait les pages
const fullName = () => vine.string().trim().minLength(3).maxLength(100)

// Jamais vérifié à la connexion : les anciens comptes ont pu choisir 6 caractères
const newPassword = () => vine.string().minLength(8)

export const createUserValidator = vine.compile(
  vine.object({
    fullName: fullName(),
    email: vine
      .string()
      .email()
      .unique(async (db, value) => {
        const user = await db.from('users').where('email', value).first()
        return !user
      }),
    password: newPassword(),
  })
)

export const updateProfileValidator = vine.compile(vine.object({ fullName: fullName() }))

// 6 chiffres ; on accepte aussi « 123 456 »
export const emailCodeValidator = vine.compile(
  vine.object({
    code: vine
      .string()
      .parse((value) => (typeof value === 'string' ? value.replace(/\s/g, '') : value))
      .regex(/^\d{6}$/),
  })
)

export const forgotPasswordValidator = vine.compile(
  vine.object({
    email: vine.string().email(),
  })
)

export const resetPasswordValidator = vine.compile(
  vine.object({
    token: vine.string(),
    password: newPassword(),
  })
)

export const changePasswordValidator = vine.compile(
  vine.object({
    currentPassword: vine.string(),
    newPassword: newPassword(),
  })
)
