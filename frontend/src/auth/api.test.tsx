import { lastRequest, mockApi, networkError, reply } from '../../test/api';
import { apiFetch, clearToken, errorMessage, getToken, setToken } from './api';
import { SESSION_EXPIRED_EVENT } from '../constants/app.constant';

describe('token storage', () => {
    it('stores, reads and clears the token', () => {
        expect(getToken()).toBeNull();
        setToken('abc');
        expect(getToken()).toBe('abc');
        expect(localStorage.getItem('auth_token')).toBe('abc');
        clearToken();
        expect(getToken()).toBeNull();
    });
});

describe('apiFetch', () => {
    const expired = jest.fn();

    beforeEach(() => {
        expired.mockClear();
        window.addEventListener(SESSION_EXPIRED_EVENT, expired);
    });
    afterEach(() => window.removeEventListener(SESSION_EXPIRED_EVENT, expired));

    it('sends the token', async () => {
        setToken('abc');
        mockApi({ 'GET /api/x/': {} });
        await apiFetch('/api/x/');
        expect(lastRequest('GET').headers.get('Authorization')).toBe('Token abc');
    });

    it('sends no credentials without a token', async () => {
        mockApi({ 'GET /api/x/': {} });
        await apiFetch('/api/x/');
        expect(lastRequest('GET').headers.has('Authorization')).toBe(false);
    });

    it('keeps the method, body and headers', async () => {
        setToken('abc');
        mockApi({ 'POST /api/x/': {} });
        await apiFetch('/api/x/', { method: 'POST', body: '{"a":1}', headers: { 'Content-Type': 'application/json' } });
        const request = lastRequest('POST');
        expect(request.body).toEqual({ a: 1 });
        expect(request.headers.get('Content-Type')).toBe('application/json');
        expect(request.headers.get('Authorization')).toBe('Token abc');
    });

    it('returns the response', async () => {
        mockApi({ 'GET /api/x/': { value: 7 } });
        expect(await (await apiFetch('/api/x/')).json()).toEqual({ value: 7 });
    });

    it('ends the session when the token is rejected', async () => {
        setToken('abc');
        mockApi({ 'GET /api/x/': reply(401) });
        expect((await apiFetch('/api/x/')).status).toBe(401);
        expect(getToken()).toBeNull();
        expect(expired).toHaveBeenCalledTimes(1);
    });

    it('keeps a session that started while the request was on its way', async () => {
        setToken('old');
        mockApi({
            'GET /api/x/': () => {
                setToken('new');
                return new Response(null, { status: 401 });
            },
        });
        await apiFetch('/api/x/');
        expect(getToken()).toBe('new');
        expect(expired).not.toHaveBeenCalled();
    });

    it('does not report an expired session without a token', async () => {
        mockApi({ 'GET /api/x/': reply(401) });
        await apiFetch('/api/x/');
        expect(expired).not.toHaveBeenCalled();
    });

    it.each([400, 403, 404, 500])('keeps the session on a %i', async (status) => {
        setToken('abc');
        mockApi({ 'GET /api/x/': reply(status) });
        await apiFetch('/api/x/');
        expect(getToken()).toBe('abc');
        expect(expired).not.toHaveBeenCalled();
    });

    it('passes network errors on', async () => {
        setToken('abc');
        mockApi({ 'GET /api/x/': networkError });
        await expect(apiFetch('/api/x/')).rejects.toThrow('Failed to fetch');
        expect(getToken()).toBe('abc');
    });
});

describe('errorMessage', () => {
    it.each([null, undefined, '', 'text', 42, {}, [], { items: [{ size: ['Invalid'] }] }])('uses the fallback for %j', (data) => {
        expect(errorMessage(data, 'Fallback')).toBe('Fallback');
    });

    it('has a default fallback', () => {
        expect(errorMessage(null)).toBe('Something went wrong. Please try again.');
    });

    it.each([
        [{ detail: 'Not found.' }, 'Not found.'],
        [{ non_field_errors: ['Bad login.'] }, 'Bad login.'],
        [{ email: ['Taken.'] }, 'Email: Taken.'],
        [{ first_name: ['Required.'] }, 'First name: Required.'],
        [{ a_b_c: 'Nope.' }, 'A b c: Nope.'],
        [{ name: ['One.', 'Two.'] }, 'Name: One. Name: Two.'],
        [{ name: ['One.'], detail: 'Two.' }, 'Name: One. Two.'],
    ])('turns %j into "%s"', (data, message) => {
        expect(errorMessage(data)).toBe(message);
    });
});
