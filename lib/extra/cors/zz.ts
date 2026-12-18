import { assert } from '@std/assert'
import { bad_request, unknown_error } from '../../error.ts'
import type { HttpRoute, HttpMethod } from '../../type.ts'
import { make_route_match } from '../../_util.ts'

type AllowOrigins = 'any' | string[]

/** CORS Options */
export
interface CorsOpts {
	allow_credentials: boolean
	allow_origins: AllowOrigins
	max_age?: number
	'Access-Control-Allow-Headers'?: string
	'Access-Control-Expose-Headers'?: string
}

/** 处理 CORS */
export
function with_cors(routes: HttpRoute[], opts: CorsOpts): HttpRoute[] {
	const two_hours = 2 * 60 * 60
	const one_day = 24 * 60 * 60
	const new_route_list: HttpRoute[] = []

	// 检查 allow_origins 格式
	let allow_origins: AllowOrigins
	const origin_allowed = (lower_origin: string) =>
		allow_origins === 'any' || allow_origins.includes(lower_origin)
	if (opts.allow_origins === 'any')
		allow_origins = 'any'
	else {
		allow_origins = []
		assert(opts.allow_origins.length > 0, 'allow_origins is empty')
		for (const origin of opts.allow_origins) {
			const lower = origin.toLowerCase()
			const url = new URL(origin)
			assert(url.origin === lower
				&& url.username === ''
				&& url.password === ''
				&& url.pathname === '/'
				&& url.search === ''
				&& url.hash === ''
			, 'invalid allowed origin: ' + origin)
			allow_origins.push(lower)
		}
	}
	// 检查 max-age
	const max_age = opts.max_age
	if (max_age !== undefined) {
		assert(Number.isSafeInteger(max_age) && max_age >= 0, 'max_age is not a positive safe integer')
		if (max_age > one_day)
			console.warn('[CORS - Firefox will ignore max-age if it is greater than one day]')
		if (max_age > two_hours)
			console.warn('[CORS - Chrome will ignore max-age if it is greater than two hours]')
	}

	// 1. preflight
	const path2methods = new Map<string, HttpMethod[]>()
	for (const [method, path] of routes) {
		const methods = path2methods.get(path) ?? []
		methods.push(method)
		path2methods.set(path, methods)
	}
	for (const [path, methods] of path2methods) {
		new_route_list.push(['OPTIONS', path,
			({ req, log }) => {
				const origin = req.headers.get('origin')
				if (origin === null) {
					log.error('[CORS - No Origin Header]')
					return bad_request()
				}
				if (!origin_allowed(origin.toLowerCase())) {
					log.error('[CORS - Origin Not Allowed]', origin)
					return bad_request()
				}

				const headers = new Headers({
					Vary: 'Origin',
					'Access-Control-Allow-Origin': origin,
					'Access-Control-Allow-Methods': methods.join(','),
				})
				if (opts.allow_credentials)
					headers.set('Access-Control-Allow-Credentials', 'true')
				if (max_age !== undefined)
					headers.set('Access-Control-Max-Age', max_age.toString())
				if (opts['Access-Control-Allow-Headers'] !== undefined)
					headers.set('Access-Control-Allow-Headers', opts['Access-Control-Allow-Headers'])
				if (opts['Access-Control-Expose-Headers'] !== undefined)
					headers.set('Access-Control-Expose-Headers', opts['Access-Control-Expose-Headers'])
				return new Response(null, {
					status: 204,
					headers,
				})
			},
			make_route_match('OPTIONS', path),
		])
	}

	// 2. real request
	for (const [method, path, handler, match] of routes) {
		assert(method !== 'OPTIONS', 'OPTIONS method is not allowed to be wrapped with CORS')
		new_route_list.push([method, path,
			async ctx => {
				const origin = ctx.req.headers.get('origin')
				if (origin === null) // 无 Origin, 不跨域
					return handler(ctx)
				const lower_origin = origin.toLowerCase()
				if (lower_origin === ctx.url.origin // 同源, 不跨域
					|| !origin_allowed(lower_origin) // 未允许的 Origin，不跨域（如 nginx 反向代理）
				)
					return handler(ctx)

				let resp: Response
				try {
					resp = await handler(ctx)
				} catch (err) {
					if (err instanceof Response)
						resp = err
					else {
						ctx.log.error('[HTTP - Unexpected Error]', err)
						resp = unknown_error()
					}
				}
				const headers = resp.headers
				headers.set('Access-Control-Allow-Origin', origin)
				if (opts.allow_credentials)
					headers.set('Access-Control-Allow-Credentials', 'true')
				if (opts['Access-Control-Expose-Headers'] !== undefined)
					headers.set('Access-Control-Expose-Headers', opts['Access-Control-Expose-Headers'])
				const vary_from_real_handler = headers.get('Vary')
				if (vary_from_real_handler === null)
					headers.set('Vary', 'Origin')
				else {
					const varies = vary_from_real_handler.split(',').map(v => v.trim().toLowerCase())
					if (!varies.includes('origin'))
						headers.set('Vary', vary_from_real_handler + ',Origin')
				}

				return resp
			},
			match,
		])
	}

	return new_route_list
}
