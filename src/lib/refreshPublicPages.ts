import { revalidateArticleLists } from './revalidateArticles'

/**
 * For route handlers that change something shown on a cached public page: a team card, a member,
 * an account's standing or a tag. Those pages are cached for a day, so the change has to expire
 * them itself.
 *
 * Refreshes after any answer except a refused sign-in or permission check. A failed request is
 * included on purpose: some handlers save in two steps, and the first may have committed. An extra
 * refresh costs one render per page; a missed one leaves a hidden or banned person on show.
 */
export function refreshingPublicPages<Args extends unknown[], R extends Response>(
  handler: (...args: Args) => Promise<R>,
): (...args: Args) => Promise<R> {
  return async (...args: Args) => {
    const response = await handler(...args)
    if (response.status !== 401 && response.status !== 403) await revalidateArticleLists()
    return response
  }
}
