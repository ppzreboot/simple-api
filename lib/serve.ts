import { not_found, unknown_error } from './error.ts'
import type { HttpCTX, RawHttpHandler, HttpRoute, HttpServerOpts, Logger } from './type.ts'
import { parse_json, parse_query } from './parse_input.ts'
import type { z } from 'zod'

const default_logger: Logger = {
	debug: (...items: unknown[]) => console.debug('[DEBUG]', ...items),
	info: (...items: unknown[]) => console.log('[INFO]', ...items),
	warn: (...items: unknown[]) => console.warn('[WARN]', ...items),
	error: (...items: unknown[]) => console.error('[ERROR]', ...items),
}

/** http server 入口 */
export
function simple_serve(opts: HttpServerOpts): RawHttpHandler {
	// 初始化 opts
	const log = opts.logger ?? default_logger
	const routes: HttpRoute[] = opts.routes.map(r => [r[0], r[1], r[2], r[3]])
	log.info('serving routes:',
		routes
			.map(r => `\n[API] ${r[0]} ${r[1]}`)
			.join('')
	)
	return async (req: Request) =>
		await handle_http({
			log,
			req,
			routes,
		})
}

const prefix_log = (log: Logger, req: Request, url: URL): Logger => ({
	debug: (...items: unknown[]) => log.debug(`[${req.method} ${url.pathname}]`, ...items),
	info: (...items: unknown[]) => log.info(`[${req.method} ${url.pathname}]`, ...items),
	warn: (...items: unknown[]) => log.warn(`[${req.method} ${url.pathname}]`, ...items),
	error: (...items: unknown[]) => log.error(`[${req.method} ${url.pathname}]`, ...items),
})

function default_parse_path<P>(_: z.ZodType<P>): P {
	throw new Error('This route does not have path parameters')
}

async function handle_http(job: {
	log: Logger
	req: Request
	routes: HttpRoute[]
}): Promise<Response> {
	const { routes, req } = job
	const url = new URL(job.req.url)
	const log = prefix_log(job.log, req, url)
	const ctx: HttpCTX = {
		log,
		url,
		req,
		parse_query: parse_query(url, log),
		parse_json: parse_json(req, log),
		parse_path: default_parse_path,
	}

	log.info('[New HTTP Request]')

	const route = router(routes, ctx)
	if (route === null) {
		log.warn('[HTTP - Not Found]')
		return not_found()
	}

	const start = Date.now()
	let response: Response
	try {
		response = await route[2](ctx)
	} catch(err) {
		if (err instanceof Response)
			response = err
		else {
			log.error('[HTTP - Unexpected Error]', err)
			response = unknown_error()
		}
	}

	log.info(`[HTTP - Response ${response.status}]`, Date.now() - start, 'ms')
	return response
}

function router(routes: HttpRoute[], ctx: HttpCTX): HttpRoute | null {
	for (const r of routes)
		if (r[3](ctx))
			return r
	return null
}
