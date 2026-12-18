import { assert } from '@std/assert'

/** 解析请求里的 cookie 里的 Session ID 的值。 */
export
function parse_sid(req: Request): string | null {
	const cookie = req.headers.get('cookie')
	if (cookie === null)
		return null

	for (let kv of cookie.split(';')) {
		kv = kv.trim()
		if (kv.startsWith('sid='))
			return kv.slice(4).trimStart()
	}
	return null
}

/** Session ID Setter 的选项。 */
export
interface SidSetterOptions {
	/** 默认 '/' */
	path?: string
	domain?: string
	max_age?: number
	/** 默认 true */
	http_only?: boolean
	/** 默认 true */
	secure?: boolean
	/** 默认 'lax' */
	same_site?: 'lax' | 'strict' | 'none'
	/** 默认 false */
	partitioned?: boolean
}
interface InitedOpts extends SidSetterOptions {
	path: string
	http_only: boolean
	secure: boolean
	same_site: 'lax' | 'strict' | 'none'
	partitioned: boolean
}

let global_opts: InitedOpts | null = null
function get_global_opts(): InitedOpts {
	assert(global_opts !== null, 'global_opts has not been initialized')
	return global_opts
}
/** 初始化全局 Session ID Setter 选项。 */
export
function init_global_sid_setter_opts(opts: SidSetterOptions = {}) {
	assert(global_opts === null, 'global_opts has been initialized already')
	if (opts.max_age !== undefined)
		assert(Number.isSafeInteger(opts.max_age) && opts.max_age >= 0, 'max_age must be a non-negative safe integer')
	if (opts.partitioned)
		assert(opts.secure !== false, 'secure must be true when partitioned is true')
	if (opts.same_site === 'none')
		assert(opts.secure !== false, "secure must be true when same_site is 'none'")
	global_opts = {
		path: opts.path ?? '/',
		domain: opts.domain,
		max_age: opts.max_age,
		http_only: opts.http_only ?? true,
		secure: opts.secure ?? true,
		same_site: opts.same_site ?? 'lax',
		partitioned: opts.partitioned ?? false,
	}
}

/** 生成 Session ID Setter。注意: 如果在全局选项中设置了 max_age，则 expires 参数会被忽略。*/
export
function make_sid_setter(sid: string, expires?: Date): string {
	let setter = `sid=${sid};`
	const opts = get_global_opts()
	setter += `Path=${opts.path};`
	if (opts.domain)
		setter += `Domain=${opts.domain};`
	if (opts.max_age !== undefined)
		setter += `Max-Age=${opts.max_age};`
	else if (expires) // 如果 max_age 不是 undefined，就不设置 expires 了
		setter += `Expires=${expires.toUTCString()};`
	if (opts.http_only)
		setter += `HttpOnly;`
	if (opts.secure)
		setter += `Secure;`
	setter += `SameSite=${opts.same_site};`
	if (opts.partitioned)
		setter += `Partitioned;`
	return setter
}

/** 生成删除 Session ID 的 Setter。 */
export
function make_sid_deleter(): string {
	let setter = `sid=;Max-Age=0;Expires=${new Date(0).toUTCString()};`
	const opts = get_global_opts()
	setter += `Path=${opts.path};`
	if (opts.domain)
		setter += `Domain=${opts.domain};`
	if (opts.partitioned)
		setter += `Partitioned;Secure;`

	return setter
}
