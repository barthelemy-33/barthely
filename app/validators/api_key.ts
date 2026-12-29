import vine from '@vinejs/vine'

export const apiKeyValidator = vine.compile(
  vine.object({
    name: vine.string().trim().minLength(2).maxLength(50),
  })
)
