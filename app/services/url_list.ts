import type { HttpRequest } from '@adonisjs/core/http'
import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import type Url from '#models/url'

type UrlQuery = ModelQueryBuilderContract<typeof Url>

export const SORTS = {
  recent: 'Plus récents',
  ancien: 'Plus anciens',
  visites: 'Plus visités',
}
type Sort = keyof typeof SORTS

export interface ListOptions {
  search: string
  tag: string
  sort: Sort
  page: number
}

export interface Pagination {
  page: number
  lastPage: number
  total: number
  previous: string | null
  next: string | null
}

// Lit la recherche, le tri et la page dans l'adresse. Une valeur invalide est ignorée.
export const readListOptions = (request: HttpRequest): ListOptions => {
  // « tag » est le nom utilisé par l'API
  const { q, tri, page, etiquette, tag = etiquette } = request.qs()
  return {
    search: typeof q === 'string' ? q.trim() : '',
    tag: typeof tag === 'string' ? tag : '',
    sort: typeof tri === 'string' && Object.hasOwn(SORTS, tri) ? (tri as Sort) : 'recent',
    page: Math.max(1, Math.min(Number.parseInt(page) || 1, 100_000)),
  }
}

// Cherche dans le titre, les étiquettes, le code court et l'adresse, et dans l'email de l'auteur pour un administrateur
const applySearch = (query: UrlQuery, search: string, withEmail: boolean) => {
  if (!search) {
    return
  }
  // % et _ sont des jokers en SQL : on les cherche comme du texte
  const text = `%${search.replace(/[\\%_]/g, '\\$&')}%`
  query.where((group) => {
    group
      .whereILike('shortUrl', text)
      .orWhereILike('originalUrl', text)
      .orWhereILike('title', text)
      .orWhereRaw("array_to_string(tags, ' ') ilike ?", [text])
    if (withEmail) {
      group.orWhereHas('user', (user) => user.whereILike('email', text))
    }
  })
}

const applySort = (query: UrlQuery, sort: Sort) => {
  if (sort === 'visites') {
    query.orderByRaw(
      '(select coalesce(sum(clicks), 0) from url_clicks where url_id = urls.id) desc'
    )
  }
  query.orderBy('id', sort === 'ancien' ? 'asc' : 'desc')
}

// Une page de liens, avec les adresses des pages voisines
export const listUrls = async (
  query: UrlQuery,
  { search, tag, sort, page }: ListOptions,
  { path, perPage, withEmail = false }: { path: string; perPage: number; withEmail?: boolean }
): Promise<{ urls: Url[]; pagination: Pagination }> => {
  applySearch(query, search, withEmail)
  if (tag) {
    query.whereRaw('? = any(tags)', [tag])
  }
  applySort(query, sort)

  let result = await query.clone().paginate(page, perPage)
  // Page vide, par exemple après avoir supprimé son dernier lien : on montre la dernière
  if (page > result.lastPage) {
    result = await query.clone().paginate(result.lastPage, perPage)
  }

  const { currentPage, lastPage, total } = result
  const link = (target: number): string => {
    const params = new URLSearchParams()
    if (search) params.set('q', search)
    if (tag) params.set('etiquette', tag)
    if (sort !== 'recent') params.set('tri', sort)
    if (target > 1) params.set('page', String(target))
    return params.size > 0 ? `${path}?${params}` : path
  }
  return {
    urls: result.all(),
    pagination: {
      page: currentPage,
      lastPage,
      total,
      previous: currentPage > 1 ? link(currentPage - 1) : null,
      next: currentPage < lastPage ? link(currentPage + 1) : null,
    },
  }
}
