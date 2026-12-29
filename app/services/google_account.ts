import string from '@adonisjs/core/helpers/string'
import { DateTime } from 'luxon'
import User from '#models/user'

export interface GoogleProfile {
  id: string
  name: string | null
  email: string | null
  emailVerified: boolean
}

type GoogleResult = { user: User } | { error: string }

// Propose un nom d'utilisateur libre à partir de l'email
const availableUsername = async (email: string): Promise<string> => {
  const base =
    email
      .split('@')[0]
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 30)
      .padEnd(3, '0') || 'utilisateur'

  let username = base
  while (await User.findBy('username', username)) {
    username = `${base}${string.generateRandom(4).toLowerCase()}`
  }
  return username
}

// Relie Google au compte de l'utilisateur déjà connecté
export const linkGoogleAccount = async (
  user: User,
  profile: GoogleProfile
): Promise<GoogleResult> => {
  const owner = await User.findBy('googleId', profile.id)
  if (owner && owner.id !== user.id) {
    return { error: 'Ce compte Google est déjà relié à un autre utilisateur' }
  }
  user.googleId = profile.id
  await user.save()
  return { user }
}

// Retrouve le compte relié à Google. Il n'est créé que depuis la page d'inscription
export const findOrCreateGoogleUser = async (
  profile: GoogleProfile,
  isSignup: boolean
): Promise<GoogleResult> => {
  const linked = await User.findBy('googleId', profile.id)
  if (linked) {
    return { user: linked }
  }

  if (!profile.email || !profile.emailVerified) {
    return { error: "Ton adresse email Google n'est pas vérifiée" }
  }

  // On ne relie pas tout seul : les anciens comptes n'ont pas confirmé leur email,
  // donc quelqu'un d'autre a pu créer ce compte avec cette adresse.
  const sameEmail = await User.query()
    .whereRaw('lower(email) = ?', [profile.email.toLowerCase()])
    .first()
  if (sameEmail) {
    return {
      error:
        'Un compte existe déjà avec cet email. Connecte-toi avec ton mot de passe, puis relie Google depuis ton profil.',
    }
  }

  if (!isSignup) {
    return { error: `Aucun compte n'existe avec ${profile.email}. Crée d'abord ton compte.` }
  }

  const username = await availableUsername(profile.email)
  const user = await User.create({
    fullName: profile.name || username,
    username,
    email: profile.email,
    password: null,
    googleId: profile.id,
    role: 'utilisateur',
    emailVerifiedAt: DateTime.now(), // déjà vérifiée par Google
  })
  return { user }
}
