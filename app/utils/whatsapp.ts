const PREFIX = 'https://wa.me/'
const DRC = '243' // indicatif de la RDC

export const MESSAGE_MAX = 1000

// Numéro international sans « + », ou null s'il est incorrect.
// Sans « + », on comprend un numéro de la RDC : 0XXXXXXXXX ou 243XXXXXXXXX.
export const readPhone = (text: string): string | null => {
  let phone = text.replace(/[\s.()-]/g, '')
  if (phone.startsWith('00')) {
    phone = `+${phone.slice(2)}`
  }

  let digits = phone
  if (phone.startsWith('+')) {
    digits = phone.slice(1)
  } else if (/^0\d{9}$/.test(phone)) {
    digits = DRC + phone.slice(1)
  } else if (!phone.startsWith(DRC)) {
    return null
  }

  if (digits.startsWith(DRC)) {
    // « +243 0812… » : le zéro est en trop
    digits = digits.replace(/^2430(?=\d{9}$)/, DRC)
    if (!/^243[1-9]\d{8}$/.test(digits)) {
      return null
    }
    return digits
  }
  if (!/^[1-9]\d{7,14}$/.test(digits)) {
    return null
  }
  return digits
}

// Adresse qui ouvre la discussion, avec le message déjà écrit
export const whatsappUrl = (phone: string, message: string): string => {
  // Un emoji coupé en deux ferait échouer l'encodage
  const text = message.replace(/\r\n?/g, '\n').trim().toWellFormed()
  if (!text) {
    return PREFIX + phone
  }
  return `${PREFIX}${phone}?text=${encodeURIComponent(text)}`
}

export const isWhatsappUrl = (address: string): boolean => address.startsWith(PREFIX)
