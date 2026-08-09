import { describe, expect, it } from '@jest/globals';
import {
    normalizeSameOriginReturnTo,
    stripAuthCallbackSecrets,
} from '@common/utils/navigationSecurity';

describe('navigation security', () => {
    const origin = 'https://my.easecation.net';

    it('keeps only same-origin application paths', () => {
        expect(normalizeSameOriginReturnTo('/ticket/123?tab=detail#reply', origin)).toBe(
            '/ticket/123?tab=detail#reply'
        );
        expect(normalizeSameOriginReturnTo('https://evil.example/path', origin)).toBe('/');
        expect(normalizeSameOriginReturnTo('//evil.example/path', origin)).toBe('/');
        expect(normalizeSameOriginReturnTo('javascript:alert(1)', origin)).toBe('/');
        expect(normalizeSameOriginReturnTo('data:text/html,unsafe', origin)).toBe('/');
        expect(normalizeSameOriginReturnTo('/login/callback', origin)).toBe('/');
    });

    it('removes credentials and redirect state from callback URLs', () => {
        expect(
            stripAuthCallbackSecrets(
                `${origin}/login/callback?token=access&access_token=oauth&id_token=identity&refresh_token=refresh&code=authorization&state=opaque&safe=1#token=fragment`
            )
        ).toBe('/login/callback?safe=1');
    });
});
