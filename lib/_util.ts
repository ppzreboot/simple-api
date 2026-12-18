import { assert } from '@std/assert'
import type { z } from 'zod'
import { bad_request } from './error.ts'
import type { HttpMethod, HttpCTX, RouteMatch } from './type.ts'

/**
 * 创建一个 "路由匹配函数"。
 * 路径参数仅支持普通 "named group"（如 `/user/:id`），
 * 不支持可选参数、正则校验、"positional group" 和 "rest group"。
 */
export
function make_route_match(method: HttpMethod, path: string): RouteMatch {
	// 无路径参数
	if (path.indexOf(':') === -1)
		return (ctx: HttpCTX) =>
			ctx.url.pathname === path && ctx.req.method === method

	// 有路径参数，如 /user/:id
	// 不支持可选参数、正则、* (0 或多个值)、+ (1或多个值)
	assert(!/[?*+(]/.test(path), `unsupported route path pattern: ${path}`)
	const url_pattern = new URLPattern({ pathname: path })
	return (ctx: HttpCTX) => {
		if (ctx.req.method !== method)
			return false
		
		const matched = url_pattern.exec({ pathname: ctx.url.pathname })
		if (matched === null)
			return false

		ctx.parse_path = <P>(schema: z.ZodType<P>): P => {
			const decoded: Record<string, string> = {}
			for (const [k, v] of Object.entries(matched.pathname.groups)) {
				try {
					decoded[k] = decodeURIComponent(v!)
				} catch {
					ctx.log.error('[Failed to decode path param]', k, v)
					throw bad_request()
				}
			}

			const result = schema.safeParse(decoded)
			if (!result.success) {
				ctx.log.error('[Failed to parse path params]', ctx.req.url)
				throw bad_request()
			}
			return result.data
		}
		return true
	}
}
