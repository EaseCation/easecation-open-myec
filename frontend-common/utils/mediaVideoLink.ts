/**
 * 抖音 / B 站作品链接工具（创作者中心 E 点申请 & 工单详情预览）
 */

/**
 * 从抖音链接中提取 aweme_id
 */
export const extractDouyinAwemeId = (url: string): string | null => {
    const patterns = [
        /\/video\/(\d{10,})/i,
        /\/note\/(\d{10,})/i,
        /\/share\/video\/(\d{10,})/i,
        /[?&]modal_id=(\d{10,})/i,
        /[?&]aweme_id=(\d{10,})/i,
        /[?&]item_ids?=(\d{10,})/i,
    ];
    for (const re of patterns) {
        const m = url.match(re);
        if (m?.[1]) return m[1];
    }
    return null;
};

/**
 * 从分享文案中抽出抖音链接
 * 例：`https://v.douyin.com/CEaOI1vGrGM/ 04/17 pdn:/ Z@m.dA :6pm`
 */
export const extractDouyinUrlFromText = (text: string): string | null => {
    const raw = String(text || '').trim();
    if (!raw) return null;
    const match =
        raw.match(/https?:\/\/(?:v\.|www\.)?douyin\.com\/[^\s"'<>）】\]]+/i) ||
        raw.match(/https?:\/\/(?:www\.)?iesdouyin\.com\/[^\s"'<>）】\]]+/i);
    if (!match?.[0]) return null;
    return match[0].replace(/[.,;:!?，。；：！？]+$/g, '');
};

/** 是否为抖音相关链接 / 含抖音短链的分享文案 */
export const isDouyinVideoUrl = (url: string): boolean =>
    /douyin\.com|iesdouyin\.com/i.test(url);

/** 是否为 B 站视频链接 */
export const isBilibiliVideoUrl = (url: string): boolean =>
    /b23\.tv|bilibili\.com\/video/i.test(url);

/** 从 B 站链接提取 BV 号 */
export const extractBilibiliBv = (url: string): string | null => {
    const m = url.match(/\/video\/(BV[a-zA-Z0-9]+)/i);
    return m?.[1] || null;
};
