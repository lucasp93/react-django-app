import { TestEnvironment } from 'jest-environment-jsdom';

/** jsdom, plus the web APIs it lacks and that Node already has. */
export default class BrowserEnvironment extends TestEnvironment {
    constructor(...args: ConstructorParameters<typeof TestEnvironment>) {
        super(...args);
        Object.assign(this.global, { Headers, Request, Response, TextDecoder, TextEncoder, structuredClone });
    }
}
