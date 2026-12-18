import type { z } from 'zod'

/** 目前支持的 http method。 */
export
type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'OPTIONS' | 'HEAD'

/** handler 的返回值。 */
export
type HttpResponse = Response | Promise<Response>

export
type RawHttpHandler = (req: Request) => Promise<Response>

/** 路由匹配函数。 */
export
type RouteMatch = (ctx: HttpCTX) => boolean

/** 一条 http 路由。 */
export
type HttpRoute = [HttpMethod, string, HttpHandler, RouteMatch]

export
type _log = (...items: unknown[]) => void

export
interface Logger {
	debug: _log
	info: _log
	warn: _log
	error: _log
}

/** 用户初始化 simple-api 时的参数。 */
export
interface HttpServerOpts {
	logger?: Logger
	routes: HttpRoute[]
}

/** HTTP 请求上下文 */
export
interface HttpCTX {
	url: URL
	/** 原始 http 请求。 */
	req: Request
	/** 默认使用 console.log，用户可自定义日志打印。 */
	log: Logger
	/** 解析 url 里的 query。
	 * @param schema 注意，此 schema 不是 zod 的 schema，而是 npm:zod-form-data 的 zfd.formData 的 schema
	 */
	parse_query: <Q>(schema: z.ZodType<Q>) => Q
	/** 解析 body 里的 json，只能读一次。 */
	parse_json: <J>(schema: z.ZodType<J>) => Promise<J>
	/** 解析 path 里的参数。初创 http_route 时，如果“路径里包含参数”，则把“解析函数”添加到 HttpCTX。 */
	parse_path?: <P>(schema: z.ZodType<P>) => P
}

export
type HttpHandler = (ctx: HttpCTX) => HttpResponse
