import type { HttpContext } from '@adonisjs/core/http'
import { appUrl } from '../../utils/app_url.js'

const routes = [
  {
    method: 'GET',
    path: '/links',
    text: 'Tes liens, par 20. « page » choisit la page, « q » cherche dans le titre, les étiquettes, le code et l’adresse. « tag » garde une seule étiquette.',
  },
  { method: 'POST', path: '/links', text: 'Crée un lien.' },
  { method: 'GET', path: '/links/:id', text: 'Montre un lien.' },
  {
    method: 'PATCH',
    path: '/links/:id',
    text: 'Modifie un lien. Son QR code reste valable si le code court ne change pas.',
  },
  { method: 'DELETE', path: '/links/:id', text: 'Supprime un lien. La réponse est vide (204).' },
  {
    method: 'GET',
    path: '/links/:id/stats',
    text: 'Visites, scans et détail des 30 derniers jours.',
  },
]

const fields = [
  { name: 'originalUrl', text: "L'adresse à ouvrir, en http ou https, jusqu'à 2 048 caractères." },
  {
    name: 'title',
    text: 'Un nom pour t’y retrouver, jusqu’à 100 caractères. « null » le retire.',
  },
  {
    name: 'tags',
    text: 'Tes étiquettes, par exemple ["École"] : 5 au plus, de 30 caractères. La liste envoyée remplace l’ancienne.',
  },
  { name: 'shortCode', text: 'Le code au choix. Sans lui, Barthely en crée un.' },
  {
    name: 'isQr',
    text: '« true » pour un QR code, rangé à part des liens. À choisir à la création.',
  },
  {
    name: 'expiresOn',
    text: 'Le dernier jour où le lien marche, par exemple 2027-06-30. « null » retire la date.',
  },
  {
    name: 'password',
    text: 'Le mot de passe demandé avant d’ouvrir le lien. « null » le retire. Il n’est jamais renvoyé.',
  },
]

const errors = [
  { name: '401', text: 'La clé est absente, fausse ou supprimée.' },
  { name: '403', text: 'Un administrateur a bloqué ce lien.' },
  { name: '404', text: "Ce lien n'existe pas, ou il n'est pas à toi." },
  { name: '409', text: 'Ce code court est déjà utilisé, ou a déjà servi à un lien supprimé.' },
  { name: '422', text: 'Un champ n’est pas valide : « errors » donne le détail.' },
  {
    name: '429',
    text: 'Trop de requêtes : attends le nombre de secondes donné par « Retry-After ».',
  },
]

export default class ApiDocsController {
  async show({ view }: HttpContext) {
    return view.render('pages/api_docs', {
      apiUrl: appUrl('api/v1'),
      exampleUrl: appUrl('aB3xY9'),
      routes,
      fields,
      errors,
    })
  }
}
