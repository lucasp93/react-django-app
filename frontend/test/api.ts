/**
 * A fake backend. No test reaches the network: a request that was not declared
 * with mockApi() fails the test that made it.
 */

interface SentRequest {
    method: string;
    url: string;
    headers: Headers;
    body: unknown;
}

type Handler = (request: SentRequest) => unknown;

let routes = new Map<string, unknown>();
let sent: SentRequest[] = [];
let unexpected: string[] = [];

/** A response with a status other than 200. */
export function reply(status: number, body?: unknown) {
    return () => new Response(body === undefined ? null : JSON.stringify(body), { status });
}

/** A response that is not JSON, such as the error page of a proxy. */
export function replyText(status: number, text = '<h1>Server Error</h1>') {
    return () => new Response(text, { status });
}

export const networkError = () => Promise.reject(new TypeError('Failed to fetch'));

/** A response that arrives when the test calls resolve(). */
export function deferred() {
    let resolve!: (body: unknown) => void;
    const promise = new Promise<unknown>((done) => {
        resolve = done;
    });
    return { handler: () => promise, resolve };
}

/**
 * Declares endpoints, as "METHOD /url?query". The value is the JSON body of a
 * 200 response, or a function such as the ones above.
 */
export function mockApi(endpoints: Record<string, unknown>) {
    for (const [key, value] of Object.entries(endpoints)) routes.set(key, value);
}

export function resetApi() {
    routes = new Map();
    sent = [];
    unexpected = [];
    window.fetch = jest.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
        const method = init.method ?? 'GET';
        const url = String(input);
        const request: SentRequest = {
            method,
            url,
            headers: new Headers(init.headers),
            body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body,
        };
        sent.push(request);

        const key = `${method} ${url}`;
        if (!routes.has(key)) {
            unexpected.push(key);
            throw new Error(`No mock for ${key}`);
        }
        const route = routes.get(key);
        const result = typeof route === 'function' ? await (route as Handler)(request) : route;
        return result instanceof Response ? result : new Response(JSON.stringify(result), { status: 200 });
    });
}

export const unexpectedRequests = () => unexpected;

export const requests = (method?: string, url?: string) =>
    sent.filter((request) => (!method || request.method === method) && (!url || request.url === url));

export function lastRequest(method: string, url?: string): SentRequest {
    const request = requests(method, url).at(-1);
    if (!request) throw new Error(`No ${method} request was sent${url ? ` to ${url}` : ''}`);
    return request;
}
