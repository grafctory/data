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

import type { Awaitable } from "@grafctory/core/async";
import type { Feed } from "@grafctory/flow";
import { items } from "@grafctory/flow/feeds";
import { bind, executor } from "@grafctory/gear";
import { createFetch, type Fetch, type Middleware } from "@grafctory/http";
import { reject } from "@grafctory/http/reject";
import { log } from "@grafctory/tape";
import { setTimeout as delay } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";
import { fetch } from "./fetch.js";


/**
 * Creates a feed carrying the given requests.
 */
function requests(...values: readonly (string | URL | Request)[]): Feed<string | URL | Request> {
	return items((async function* () { yield* values; })());
}

/**
 * Drains a feed into an array.
 *
 * Hand-rolled rather than delegating to `Array.fromAsync()`, which the `ES2022` library the project compiles against
 * doesn't provide.
 */
async function collect<V>(feed: AsyncIterable<V>): Promise<readonly V[]> {

	const collected: V[] = [];

	for await (const item of feed) { collected.push(item); } // draining a feed has no functional equivalent

	return collected;

}

/**
 * Decodes response bodies as text.
 */
async function text(responses: readonly Response[]): Promise<string> {
	return (await Promise.all(responses.map(response => response.text()))).join("");
}

/**
 * Creates a transport returning the response of `handler`, recording the exchanges routed through it.
 */
function transport(handler: (request: Request) => Awaitable<Response>) {

	const exchanges: Request[] = [];

	const stub: Fetch = async (input, init) => {

		const request = new Request(input, init);

		exchanges.push(request); // recording an exchange has no functional equivalent

		return handler(request);

	};

	return { exchanges, stub };

}

/**
 * Runs `task` under an execution routing exchanges through `stub`, draining the feed it yields.
 */
function run<V>(stub: Fetch, task: () => AsyncIterable<V>): Promise<readonly V[]> {
	return executor(bind(createFetch, () => stub))(() => collect(task()));
}


////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

describe("fetch", () => {

	describe("requests", () => {

		it("accepts URL strings, URL objects and requests", async () => {

			const { exchanges, stub } = transport(() => new Response("body"));

			await run(stub, () => fetch()(requests(
				"https://example.com/string",
				new URL("https://example.com/url"),
				new Request("https://example.com/request")
			)));

			expect(exchanges.map(({ url }) => url)).toEqual([
				"https://example.com/string",
				"https://example.com/url",
				"https://example.com/request"
			]);

		});

	});

	describe("responses", () => {

		it("emits the response of each request", async () => {

			const { stub } = transport(({ url }) => new Response(url.endsWith("/one") ? "alpha" : "beta"));

			const responses = await run(stub, () => fetch()(requests(
				"https://example.com/one",
				"https://example.com/two"
			)));

			expect(await text(responses)).toBe("alphabeta");

		});

		it("emits a response with its body unread", async () => {

			const { stub } = transport(() => new Response("body"));

			const responses = await run(stub, () => fetch()(requests("https://example.com/")));

			expect(responses[0]?.bodyUsed).toBe(false);

		});

		it("emits a response without a body", async () => {

			const { stub } = transport(() => new Response(null, { status: 204 }));

			const responses = await run(stub, () => fetch()(requests("https://example.com/")));

			expect(responses.map(({ status, body }) => ({ status, body }))).toEqual([{ status: 204, body: null }]);

		});

		it("emits a response stating an unsuccessful status as it stands", async () => {

			const { stub } = transport(({ url }) => url.endsWith("/gone")
				? new Response("missing", { status: 404 })
				: new Response("body")
			);

			const responses = await run(stub, () => fetch()(requests(
				"https://example.com/gone",
				"https://example.com/here"
			)));

			expect(responses.map(({ status }) => status)).toEqual([404, 200]);
			expect(await text(responses)).toBe("missingbody");

		});

		it("emits a synthetic response for an exchange failing without a response", async () => {

			const { stub } = transport(() => { throw new Error("broken transport"); });

			const responses = await run(stub, () => fetch()(requests("https://example.com/down")));

			expect(responses.map(({ url, status }) => ({ url, status }))).toEqual([
				{ url: "https://example.com/down", status: 502 }
			]);

			expect(responses[0]?.headers.get("Proxy-Status")).toMatch(/error=destination_unavailable/);

		});

		it("emits a synthetic response for a malformed URL without sending it", async () => {

			const { exchanges, stub } = transport(() => new Response("body"));

			const responses = await run(stub, () => fetch()(requests(
				"malformed",
				"https://example.com/"
			)));

			expect(exchanges.map(({ url }) => url)).toEqual(["https://example.com/"]);

			expect(responses.map(({ status }) => status)).toEqual([400, 200]);
			expect(responses[0]?.url).toBe("malformed");
			expect(responses[0]?.headers.get("Proxy-Status")).toMatch(/error=http_request_error/);

		});

	});

	describe("execution", () => {

		it("routes exchanges through the bound fetch client", async () => {

			const { exchanges, stub } = transport(() => new Response("body"));

			await run(stub, () => fetch()(requests("https://example.com/")));

			expect(exchanges).toHaveLength(1);

		});

		it("falls back on the standard fetch function if no client is bound", async () => {

			const { exchanges, stub } = transport(() => new Response("body"));

			vi.stubGlobal("fetch", stub);

			try {

				await executor()(() => collect(fetch()(requests("https://example.com/"))));

			} finally {

				vi.unstubAllGlobals();

			}

			expect(exchanges).toHaveLength(1);

		});

		it("fails if no execution is running", async () => {

			expect(() => fetch()).toThrow(/missing executor/); // the client is resolved as the task is created

		});

	});

	describe("header fields", () => {

		it("sends desktop browser fields", async () => {

			const { exchanges, stub } = transport(() => new Response("body"));

			await run(stub, () => fetch()(requests("https://example.com/")));

			expect(exchanges[0]?.headers.get("User-Agent")).toMatch(/^Mozilla\/5\.0 .* Chrome\/\d/);
			expect(exchanges[0]?.headers.get("Accept")).toMatch(/^text\/html,/);

		});

		it("keeps the fields already stated by the request", async () => {

			const { exchanges, stub } = transport(() => new Response("body"));

			await run(stub, () => fetch()(requests(new Request("https://example.com/", {
				headers: { "Accept": "text/csv", "User-Agent": "agent/1.0" }
			}))));

			expect(exchanges[0]?.headers.get("Accept")).toBe("text/csv");
			expect(exchanges[0]?.headers.get("User-Agent")).toBe("agent/1.0");

		});

		it("keeps the fields stated by middlewares", async () => {

			const { exchanges, stub } = transport(() => new Response("body"));

			const accepting: Middleware = fetcher => (input, init) => {

				const request = new Request(input, init);

				request.headers.set("Accept", "application/json");

				return fetcher(request);

			};

			await run(stub, () => fetch(accepting)(requests("https://example.com/")));

			expect(exchanges[0]?.headers.get("Accept")).toBe("application/json");

		});

		it("leaves the content coding to the transport", async () => {

			const { exchanges, stub } = transport(() => new Response("body"));

			await run(stub, () => fetch()(requests("https://example.com/")));

			// only the transport knows the codings it decodes: advertising others would leave a body compressed

			expect(exchanges[0]?.headers.get("Accept-Encoding")).toBeNull();

		});

	});

	describe("streaming", () => {

		it("draws one response at a time", async () => {

			const { exchanges, stub } = transport(() => new Response("body"));

			await executor(bind(createFetch, () => stub))(async () => {

				const responses = fetch()(requests(
					"https://example.com/one",
					"https://example.com/two"
				))[Symbol.asyncIterator]();

				await responses.next();

				expect(exchanges).toHaveLength(1);

				await responses.return?.();

			});

		});

		it("reads an endless source only as long as the feed is consumed", async () => {

			const { exchanges, stub } = transport(() => new Response("body"));

			const endless = items((async function* () { while ( true ) { yield "https://example.com/"; } })());

			await executor(bind(createFetch, () => stub))(async () => {

				const responses = fetch()(endless)[Symbol.asyncIterator]();

				await responses.next();
				await responses.return?.(); // as a downstream take() would, once satisfied

			});

			await delay(10); // teardown propagates upstream asynchronously

			expect(exchanges).toHaveLength(1);

		});

		it("exchanges each request on its own across applications", async () => {

			const { exchanges, stub } = transport(({ url }) => new Response(url.endsWith("/one") ? "alpha" : "beta"));

			await executor(bind(createFetch, () => stub))(async () => {

				const task = fetch(); // the client is resolved from the execution enclosing the construction

				expect(await text(await collect(task(requests("https://example.com/one"))))).toBe("alpha");
				expect(await text(await collect(task(requests("https://example.com/two"))))).toBe("beta");

			});

			expect(exchanges).toHaveLength(2);

		});

	});

	describe("middlewares", () => {

		/**
		 * Creates a middleware appending `tag` to the `X-Tags` field of the request.
		 */
		function tagging(tag: string): Middleware {

			return fetcher => (input, init) => {

				const request = new Request(input, init);
				const tags = request.headers.get("X-Tags");

				request.headers.set("X-Tags", tags === null ? tag : `${tags},${tag}`);

				return fetcher(request);

			};

		}


		it("layers middlewares in request processing order", async () => {

			const { exchanges, stub } = transport(() => new Response("body"));

			await run(stub, () => fetch(tagging("first"), tagging("second"))(requests("https://example.com/")));

			expect(exchanges[0]?.headers.get("X-Tags")).toBe("first,second");

		});

		it("relays failed exchanges to middlewares as responses", async () => {

			const { stub } = transport(() => { throw new Error("broken transport"); });

			const statuses: number[] = [];

			const recording: Middleware = fetcher => (input, init) => fetcher(input, init).then(response => {

				statuses.push(response.status); // recording a status has no functional equivalent

				return response;

			});

			await run(stub, () => fetch(recording)(requests(
				"malformed",
				"https://example.com/down"
			)));

			expect(statuses).toEqual([400, 502]);

		});

		it("drops the requests rejected by the reject middleware", async () => {

			const {
				exchanges,
				stub
			} = transport(({ url }) => url.endsWith("/gone") ? new Response(null, { status: 404 })
				: url.endsWith("/down") ? Promise.reject(new Error("broken transport"))
					: new Response("body")
			);

			const responses = await run(stub, () => fetch(reject())(requests(
				"malformed",
				"https://example.com/gone",
				"https://example.com/down",
				"https://example.com/here"
			)));

			expect(exchanges).toHaveLength(3);
			expect(responses.map(({ status }) => status)).toEqual([200]);

		});

		it("drops the requests rejected by a reject middleware stated after others", async () => {

			const { stub } = transport(({ url }) => url.endsWith("/gone") ? new Response(null, { status: 404 })
				: new Response("body")
			);

			const responses = await run(stub, () => fetch(tagging("outer"), reject())(requests(
				"https://example.com/gone",
				"https://example.com/here"
			)));

			expect(responses.map(({ status }) => status)).toEqual([200]);

		});

		it("drops the requests whose unsuccessful response a middleware answers on its own", async () => {

			const { exchanges, stub } = transport(() => new Response("body"));

			const answering: Middleware = fetcher => (input, init) => new Request(input, init).url.endsWith("/cached")
				? Promise.resolve(new Response(null, { status: 404 }))
				: fetcher(input, init);

			const responses = await run(stub, () => fetch(reject(), answering)(requests(
				"https://example.com/cached",
				"https://example.com/here"
			)));

			expect(exchanges).toHaveLength(1);
			expect(responses.map(({ status }) => status)).toEqual([200]);

		});

	});

	describe("failures", () => {

		const broken: Middleware = () => () => Promise.reject(new Error("broken middleware"));


		it("propagates an error reported by the source", async () => {

			const { stub } = transport(() => new Response("body"));

			const failing = items((async function* () {
				yield "https://example.com/";
				throw new Error("broken source");
			})());

			await expect(run(stub, () => fetch()(failing))).rejects.toThrow("broken source");

		});

		it("drops the requests a middleware rejects with a problem", async () => {

			const { exchanges, stub } = transport(() => new Response("body"));

			const denying: Middleware = fetcher => (input, init) => new Request(input, init).url.endsWith("/denied")
				? Promise.reject({ status: 403, detail: "denied" })
				: fetcher(input, init);

			const responses = await run(stub, () => fetch(denying)(requests(
				"https://example.com/denied",
				"https://example.com/here"
			)));

			expect(exchanges).toHaveLength(1);
			expect(responses.map(({ status }) => status)).toEqual([200]);

		});

		it.each<[string, readonly Middleware[]]>([
			["alone", [broken]],
			["before the reject middleware", [broken, reject()]],
			["after the reject middleware", [reject(), broken]]
		])("propagates an error thrown by a middleware stated %s", async (_, middlewares) => {

			const { stub } = transport(() => new Response("body"));

			await expect(run(stub, () => fetch(...middlewares)(requests("https://example.com/")))).rejects.toThrow(
				"broken middleware"
			);

		});

	});

	describe("logging", () => {

		/**
		 * Runs `action`, capturing the entries logged meanwhile alongside its outcome.
		 *
		 * Entries are captured with their level and text, so that assertions can rest on the severity of an entry and on
		 * the address it names rather than on the wording the monitor phrases it with.
		 */
		async function logged<V>(action: () => Promise<V>): Promise<readonly [value: V, entries: readonly {

			readonly level: string
			readonly text: string

		}[]]> {

			const entries: { readonly level: string, readonly text: string }[] = [];

			log({
				reset: true,
				sinks: { // capturing an entry has no functional equivalent
					capture: record => {
						entries.push({
							level: record.level,
							text: record.message.map(String).join("")
						});
					}
				},
				loggers: [{ category: [], sinks: ["capture"], lowestLevel: "trace" }]
			});

			try {

				return [await action(), entries];

			} finally {

				log({ reset: true, sinks: {}, loggers: [] });

			}

		}


		it("logs each exchange as middlewares leave its request", async () => {

			const { stub } = transport(() => new Response("body"));

			const redirecting: Middleware = fetcher => () => fetcher("https://example.com/redirected");

			const [, entries] = await logged(() => run(stub, () => fetch(redirecting)(requests(
				"https://example.com/one",
				"https://example.com/two"
			))));

			const texts = entries.map(({ text }) => text);

			expect(texts.filter(text => text.includes("https://example.com/redirected"))).toHaveLength(2);
			expect(texts.filter(text => /https:\/\/example\.com\/(one|two)\b/.test(text))).toEqual([]);

		});

		it("logs a failed exchange as the response answering it, even if the feed drops it", async () => {

			const { stub } = transport(({ url }) => url.endsWith("/gone") ? new Response(null, { status: 404 })
				: url.endsWith("/down") ? Promise.reject(new Error("broken transport"))
					: new Response("body")
			);

			const [, entries] = await logged(() => run(stub, () => fetch(reject())(requests(
				"malformed",
				"https://example.com/gone",
				"https://example.com/down",
				"https://example.com/here"
			))));

			const warnings = entries.filter(({ level }) => level === "warning").map(({ text }) => text);

			expect(warnings).toEqual([
				expect.stringContaining("malformed"),
				expect.stringContaining("https://example.com/gone"),
				expect.stringContaining("https://example.com/down")
			]);

		});

		it("leaves the logging of a request answered without sending it to the middleware", async () => {

			const { stub } = transport(() => new Response("body"));

			const answering: Middleware = fetcher => (input, init) => new Request(input, init).url.endsWith("/cached")
				? Promise.resolve(new Response("cached"))
				: fetcher(input, init);

			const [, entries] = await logged(() => run(stub, () => fetch(answering)(requests(
				"https://example.com/cached",
				"https://example.com/here"
			))));

			const texts = entries.map(({ text }) => text);

			expect(texts.filter(text => text.includes("https://example.com/cached"))).toEqual([]);
			expect(texts.filter(text => text.includes("https://example.com/here"))).not.toEqual([]);

		});

	});

});
