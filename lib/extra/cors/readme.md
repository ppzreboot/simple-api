[参考 MDN - Cross-Origin Resource Sharing (CORS)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)

*处理 CORS* 围绕以下 HTTP Headers 展开:
+ Access-Control-Allow-Origin
+ Access-Control-Allow-Credentials
+ Access-Control-Allow-Methods
+ Access-Control-Allow-Headers
+ Access-Control-Expose-Headers
+ Access-Control-Max-Age

## FYI on CORS

##### 404 没有 CORS 头

`with_cors` 不处理不存在的 route。
路径不存在，或 method 不匹配时，`simple_serve` 直接响应 404，不会加上 CORS 头。
跨域页面里的 JS 因此读不到这个 404，浏览器只会报 CORS 失败。

##### Simple GET Request with Credential
[原文链接](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS#requests_with_credentials)

```js
const url = 'https://bar.other/resources/credentialed-content/'

const request = new Request(url, { credentials: 'include' })

const fetch_promise = fetch(request)
fetch_promise.then((response) => console.log(response))
```

Since this is a simple GET request, it is **not preflighted** but the browser will **reject** any response that does **not have** the Access-Control-Allow-Credentials header set to true, and not make the response available to the invoking web content.
