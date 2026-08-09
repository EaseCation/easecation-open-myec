import DOMPurify from 'dompurify';

export const sanitizeUserHtml = (html: string): string =>
    DOMPurify.sanitize(html, {
        USE_PROFILES: { html: true },
        FORBID_TAGS: [
            'button',
            'embed',
            'form',
            'iframe',
            'input',
            'math',
            'object',
            'option',
            'select',
            'style',
            'svg',
            'textarea',
        ],
        FORBID_ATTR: ['formaction', 'srcdoc', 'style'],
        ALLOW_DATA_ATTR: false,
        RETURN_TRUSTED_TYPE: false,
    });
