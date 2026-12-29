/*
|--------------------------------------------------------------------------
| Validator file
|--------------------------------------------------------------------------
|
| Messages d'erreur de validation en français.
|
*/

import vine, { SimpleMessagesProvider } from '@vinejs/vine'

vine.messagesProvider = new SimpleMessagesProvider(
  {
    'required': 'Le champ {{ field }} est obligatoire',
    'string': 'Le champ {{ field }} doit être un texte',
    'email': "L'adresse email n'est pas valide",
    'url': "L'URL doit être valide et commencer par http:// ou https://",
    'url.url': "L'adresse doit être complète et commencer par https://",
    'minLength': 'Le champ {{ field }} doit contenir au moins {{ min }} caractères',
    'maxLength': 'Le champ {{ field }} ne doit pas dépasser {{ max }} caractères',
    'email.database.unique': 'Cet email est déjà utilisé',
    'shortUrl.regex': 'Le code court ne peut contenir que des lettres, des chiffres et . _ @ -',
    'shortUrl.notIn': "Ce code est réservé par l'application",
    'shortCode.regex': 'Le code court ne peut contenir que des lettres, des chiffres et . _ @ -',
    'shortCode.notIn': "Ce code est réservé par l'application",
    'expiresOn.date': "La date de fin n'est pas valide",
    'tags.array.maxLength': '{{ max }} étiquettes maximum par lien',
    'tags.*.maxLength': 'Une étiquette ne doit pas dépasser {{ max }} caractères',
    'tags.*.minLength': 'Une étiquette ne peut pas être vide',
    'tags.*.required': 'Une étiquette ne peut pas être vide',
    'reason.enum': 'Choisis une raison dans la liste',
    'code.regex': 'Le code contient 6 chiffres',
    'color.regex': "La couleur du code n'est pas valide",
    'background.regex': "La couleur du fond n'est pas valide",
    'cornerColor.regex': "La couleur des coins n'est pas valide",
    'frameColor.regex': "La couleur du cadre n'est pas valide",
    'logo.regex': 'Le logo doit être une image PNG',
    'logo.maxLength': 'Le logo est trop lourd, choisis une image plus simple',
  },
  {
    fullName: 'nom complet',
    password: 'mot de passe',
    currentPassword: 'mot de passe actuel',
    newPassword: 'nouveau mot de passe',
    originalUrl: 'URL',
    url: 'adresse',
    shortUrl: 'code court',
    shortCode: 'code court',
    token: 'jeton',
    name: 'nom',
    title: 'titre',
    phone: 'numéro WhatsApp',
    message: 'message',
    link: 'lien court',
    reason: 'raison',
    details: '« ce que tu as vu »',
    tags: 'étiquettes',
    frameText: 'texte du cadre',
  }
)
