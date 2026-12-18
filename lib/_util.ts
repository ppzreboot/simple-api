import type { z } from 'zod'
import { bad_request } from './error.ts'
import type { HttpMethod, HttpCTX, RouteMatch } from './type.ts'

/** 创建一个 "路由匹配函数"。路径参数仅支持 "named group"，不支持 "positional group" 和 "rest group"。 */
export
function make_route_match(method: HttpMethod, path: string): RouteMatch {
	// 无路径参数
	if (path.indexOf(':') === -1)
		return (ctx: HttpCTX) =>
			ctx.url.pathname === path && ctx.req.method === method

	// 有路径参数，如 /user/:id
	const url_pattern = new URLPattern({ pathname: path })
	return (ctx: HttpCTX) => {
		if (ctx.req.method !== method)
			return false
		
		const matched = url_pattern.exec({ pathname: ctx.url.pathname })
		if (matched === null)
			return false

		ctx.parse_path = <P>(schema: z.ZodType<P>): P => {
			const result = schema.safeParse(matched.pathname.groups)
			if (!result.success) {
				ctx.log.error('[Failed to parse path params]', ctx.req.url)
				throw bad_request()
			}
			return result.data
		}
		return true
	}
}
