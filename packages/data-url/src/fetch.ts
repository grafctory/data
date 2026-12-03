/*
 * Copyright © 2026 Metreeca srl
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import type { Task } from "@grafctory/flow";
import { items } from "@grafctory/flow/feeds";
import { service } from "@grafctory/gear";
import { createFetch, type Middleware } from "@grafctory/http";
import { headers } from "@grafctory/http/headers";
import { monitor } from "@grafctory/http/monitor";
import { isProblem } from "@grafctory/http/reject";
import { resolve } from "@grafctory/http/resolve";
import { transport } from "@grafctory/http/transport";
import { log } from "@grafctory/tape";


/**
 * The `User-Agent` field stated on every exchange.
 *
 * States a current desktop Chrome, so that sites serving unattended clients differently, or refusing them altogether,
 * are scraped as a browser would be. The platform token and the `AppleWebKit` and `Safari` tokens are frozen by the
 * reduced user agent Chrome sends, leaving the Chrome version as the only one to be kept in step.
 *
 * @see {@link https://www.rfc-editor.org/rfc/rfc9110#section-10.1.5 RFC 9110 § 10.1.5 - User-Agent}
 * @see {@link https://developer.chrome.com/docs/privacy-security/user-agent-client-hints User-Agent Client Hints}
 */
const UserAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"
	+" AppleWebKit/537.36 (KHTML, like Gecko)"
	+" Chrome/151.0.0.0"
	+" Safari/537.36";

/**
 * The `Accept` field stated on every exchange.
 *
 * Ranks media types as Chrome ranks them, down to the `q=0.8` weight carried by the catch-all entry, so that a site
 * reading the field against the browser claimed by {@link UserAgent} is not handed a mismatched pair to fingerprint.
 *
 * @see {@link https://www.rfc-editor.org/rfc/rfc9110#section-12.5.1 RFC 9110 § 12.5.1 - Accept}
 */
const Accept = "text/html,"
	+"application/xhtml+xml,"
	+"application/xml;q=0.9,"
	+"*/*;q=0.8";


const logger = log(import.meta.url);


////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * Creates a resource fetcher.
 *
 * The generated task converts a feed of requests into a feed of
 * {@link https://developer.mozilla.org/docs/Web/API/Response Response} objects, so that a consumer draws on remote and
 * local resources through the client the execution supplies rather than through one of its own.
 *
 * A request is given as the standard `fetch()` function accepts it, that is as a URL string, a
 * {@link https://developer.mozilla.org/docs/Web/API/URL URL} object or a
 * {@link https://developer.mozilla.org/docs/Web/API/Request Request} object. A response is emitted as soon as its head
 * is received, with the body left unread for the consumer to draw or discard. A response carrying no body, such as one
 * answering a `HEAD` request or stating a `204` status, is emitted all the same.
 *
 * Exchanges are routed through the fetch client of the {@link @grafctory/gear!index.executor execution} enclosing the
 * call to this factory, so the transport is chosen by the job rather than by the task. Binding {@link createFetch}
 * routes every exchange through a throttled, cached or stubbed client without altering the task. An execution with no
 * such binding falls back on the standard `fetch` function provided by the platform.
 *
 * Exchanges are sent with desktop browser `User-Agent` and `Accept` fields. Sites that serve unattended clients
 * differently, or refuse them altogether, are thus scraped as a browser would be. A request that already states one of
 * these fields keeps its own value, and so do the values stated by `middlewares`.
 *
 * The task states no `Accept-Encoding` field of its own, leaving content coding to the fetch client. That client
 * negotiates the coding and decodes response bodies before they reach the consumer, so bodies are always read decoded.
 *
 * > [!NOTE]
 * >
 * > - **Incremental**: each response is emitted as soon as its head is received, so the feed produced runs dry when
 * >   the source does, and an endless source is read for as long as the feed is consumed.
 * > - **Streaming**: responses are drawn one at a time and handed over with the body unread, none retained, so
 * >   resources of any size are handled without holding them in memory, as long as each body is read or cancelled
 * >   before the next response is drawn.
 * > - **Stateless**: the task keeps no state across requests, so the outcome is unaffected by how the feed is split
 * >   across nested feeds or runs; any state carried across exchanges belongs to `middlewares` and the fetch client.
 *
 * By default, every request yields a response. Downstream stages can thus back off on a failing address or tell a
 * missing resource from a temporary failure. An unsuccessful response from the origin is emitted as it stands. A
 * request that gets no response, because its URL is malformed or its exchange fails, is answered with a synthetic
 * response instead. That response states the requested address as its `url`, the kind of failure as its `status`
 * and the reason in its `Proxy-Status` field. Its `application/problem+json` body describes the failure as well.
 *
 * Failed exchanges reach `middlewares` as these responses too, never as rejections. A
 * {@link @grafctory/http!throttle.throttle throttle()} middleware stated among them thus retries transient failures,
 * such as timeouts and refused connections, without stating any further middleware.
 *
 * Stating the {@link @grafctory/http!reject.reject reject()} middleware first restricts the feed to successful
 * responses. It turns every unsuccessful response into a {@link @grafctory/http!reject.Problem problem}, synthetic
 * responses included. The feed drops each request answered by a problem and runs to completion over the others.
 *
 * Whatever the middlewares, the feed drops every request rejected with a problem and fails on any other rejection. A
 * transport failure thus never stops a run. An error thrown by a faulty middleware does stop it, wherever that
 * middleware is stated, so that a bug in the code of a pipe never goes unnoticed.
 *
 * Every exchange is logged as it is performed, so a run leaves a trace of the resources it drew on and of the ones it
 * was denied. Requests are logged as `middlewares` leave them. A failed exchange is logged as the response answering
 * it. If a middleware answers a request without sending it, logging that answer is up to the middleware.
 *
 * @param middlewares The middlewares to be layered over the fetch client, in request processing order
 *
 * @returns A task converting a feed of requests into a feed of responses
 *
 * @throws {@link !Error Error} If no execution is running, as the fetch client is resolved when the task is created
 *
 * @throws {@link !Error Error} While the feed is consumed, any error the source reports while producing requests, and
 *     any rejection other than a {@link @grafctory/http!reject.Problem problem} raised by `middlewares` for an exchange
 *
 * @see {@link https://developer.mozilla.org/docs/Web/API/Window/fetch `fetch()`}
 * @see {@link @grafctory/http!resolve.resolve resolve()} for the synthetic responses answering failed exchanges
 * @see {@link https://www.rfc-editor.org/rfc/rfc9209 RFC 9209 - The Proxy-Status HTTP Response Header Field}
 *
 * @group Factories
 */
export function fetch(...middlewares: readonly Middleware[]): Task<string | URL | Request, Response> {

	const client = service(createFetch);

	return requests => items((async function* () {

		const send = createFetch(
			...middlewares,
			monitor(logger),
			resolve(),
			headers({

				"Accept": Accept,
				"User-Agent": UserAgent

			}),
			transport(client)
		);

		for await (const request of requests) {

			yield* await send(request).then(
				response => [response],
				error => isProblem(error) ? [] : Promise.reject(error)
			);

		}

	})());

}
