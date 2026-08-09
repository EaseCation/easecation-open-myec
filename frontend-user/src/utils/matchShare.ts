/**
 * EaseCation Match Recap Card v4 - Tactical HUD
 *
 * Valorant-inspired competitive match recap.
 * Sharp cut corners, bold numerals, tactical grid, high contrast.
 * 1080 x 1920 vertical canvas, 2x for retina.
 *
 * Background: game-specific atmosphere images.
 * All data is drawn by canvas, nothing baked into backgrounds.
 */

import { BACKEND_DOMAIN }         from '@common/global';
import { formatGameName }      from './formatGameName';
import { formatMapName } from './formatMapName';

type BedWarsMatchFactors = Record<string, any>;
type SwMatchFactors = Record<string, any>;

/* ================================================================== */
/*  Canvas Helpers                                                     */
/* ================================================================== */

const loadImg = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
});

/** Beveled / clipped-corner rectangle (tactical cut). */
const cutRect = (
    ctx: CanvasRenderingContext2D,
    x: number, y: number, w: number, h: number, c: number,
) => {
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + h - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
};

/** Small rounded rect. */
const rrect = (
    ctx: CanvasRenderingContext2D,
    x: number, y: number, w: number, h: number, r: number,
) => {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
};

/* ================================================================== */
/*  Font System                                                        */
/* ================================================================== */

const FONT_NUM = '"Rajdhani", "Barlow Condensed", "DIN Alternate", "Inter Tight", system-ui, sans-serif';
const FONT_CN  = '"HarmonyOS Sans SC", "MiSans", "Alibaba PuHuiTi 3.0", "Source Han Sans SC", "Noto Sans SC", system-ui, sans-serif';

function fmtMap(raw?: string): string {
    return formatMapName(raw);
}

/* ================================================================== */
/*  Rating Labels                                                      */
/* ================================================================== */

function getRatingLabel(r: number): string {
    if (r >= 1.20) return '\u8868\u73b0\u51fa\u8272';
    if (r >= 1.05) return '\u9ad8\u4e8e\u57fa\u51c6';
    if (r >= 0.95) return '\u7a33\u5b9a\u53d1\u6325';
    if (r >= 0.80) return '\u72b6\u6001\u4e00\u822c';
    return '\u72b6\u6001\u5f85\u56de\u5347';
}

function getPlaystyle(f: BedWarsMatchFactors | SwMatchFactors, game: string): string {
    if (game === 'bedwars') {
        const b = f as BedWarsMatchFactors;
        const items = [
            { l: '\u8fdb\u653b\u6838\u5fc3', v: b.combatFactor },
            { l: '\u63a8\u8fdb\u624b',       v: b.objectiveFactor },
            { l: '\u8d44\u6e90\u8fd0\u8425', v: b.economyFactor },
            { l: '\u751f\u5b58\u7a33\u5b9a', v: b.survivalFactor },
            { l: '\u56e2\u961f\u652f\u63f4', v: b.teamworkFactor },
        ];
        const best = items.reduce((a, b) => b.v > a.v ? b : a);
        return best.v >= 1.0 ? best.l : '\u7a33\u5b9a\u53d1\u6325';
    }
    const w = f as SwMatchFactors;
    const items = [
        { l: '\u751f\u5b58\u4e13\u5bb6', v: w.survivalFactor },
        { l: '\u6218\u6597\u624b',       v: w.combatFactor },
        { l: '\u6392\u540d\u7a33\u5b9a', v: w.rankFactor },
        { l: '\u8d44\u6e90\u8fd0\u8425', v: w.resourceFactor },
    ];
    const best = items.reduce((a, b) => b.v > a.v ? b : a);
    return best.v >= 1.0 ? best.l : '\u72b6\u6001\u5f85\u56de\u5347';
}

function getHighlights(f: BedWarsMatchFactors | SwMatchFactors, game: string): string[] {
    const items: string[] = [];
    if (game === 'bedwars') {
        const b = f as BedWarsMatchFactors;
        if (b.bedsDestroyed >= 1)     items.push('\u62c6\u5e8a ' + b.bedsDestroyed);
        if (b.objectiveFactor >= 1.10) items.push('\u63a8\u8fdb\u8282\u594f\u5f3a');
        if (b.economyFactor >= 1.10)   items.push('\u8d44\u6e90\u8fd0\u8425\u4f18\u79c0');
        if (b.combatFactor >= 1.10)    items.push('\u6218\u6597\u8868\u73b0\u7a81\u51fa');
        if (b.survivalFactor >= 1.10)  items.push('\u751f\u5b58\u8868\u73b0\u4f18\u79c0');
        if (b.kills >= 5)              items.push(b.kills + ' \u51fb\u6740');
    } else {
        const w = f as SwMatchFactors;
        if (w.rank > 0 && w.rank <= 3) items.push('#' + w.rank + ' \u6392\u540d\u8868\u73b0\u7a81\u51fa');
        if (w.survivalFactor >= 1.10)  items.push('\u751f\u5b58\u8868\u73b0\u4f18\u79c0');
        if (w.combatFactor < 0.95)     items.push('\u6218\u6597\u5f85\u63d0\u5347');
        if (w.kills >= 4)              items.push(w.kills + ' \u51fb\u6740');
    }
    return items.slice(0, 3);
}

/* ================================================================== */
/*  Themes                                                              */
/* ================================================================== */

const SHARE_THEME_BEDWARS = {
    bg: '/assets/share-bg/bedwars_share_bg_vertical.png',
    theme: '#ff8a1c',
    themeStrong: '#ff4655',
    themeSoft: 'rgba(255, 138, 28, 0.16)',
    modeLabel: '\u8d77\u5e8a\u6218\u4e89',
};

const SHARE_THEME_SKYWARS = {
    bg: '/assets/share-bg/skywars_share_bg_vertical.png',
    theme: '#38bdf8',
    themeStrong: '#0ea5e9',
    themeSoft: 'rgba(56, 189, 248, 0.16)',
    modeLabel: '\u7a7a\u5c9b\u6218\u4e89',
};

type ThemeConfig = typeof SHARE_THEME_BEDWARS;

/* ================================================================== */
/*  Drawing Primitives                                                 */
/* ================================================================== */

function drawText(
    ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
    opts: { size?: number; weight?: string; color?: string; align?: 'center' | 'end' | 'left' | 'right' | 'start'; font?: string } = {},
) {
    const size   = opts.size   ?? 16;
    const weight = opts.weight ?? '400';
    const font   = opts.font   ?? FONT_CN;
    ctx.font      = weight + ' ' + size + 'px ' + font;
    ctx.fillStyle = opts.color ?? '#ffffff';
    ctx.textAlign = opts.align ?? 'left';
    ctx.fillText(text, x, y);
}

/** Tactical beveled panel. */
function drawPanel(
    ctx: CanvasRenderingContext2D,
    x: number, y: number, w: number, h: number, cut: number,
    opts: { bg?: string; border?: string; accent?: string; accentSide?: 'left' | 'top' | 'bottom' } = {},
) {
    cutRect(ctx, x, y, w, h, cut);
    ctx.fillStyle   = opts.bg     ?? 'rgba(255,255,255,0.03)';
    ctx.fill();
    ctx.strokeStyle = opts.border ?? 'rgba(255,255,255,0.07)';
    ctx.lineWidth   = 1;
    ctx.stroke();
    if (opts.accent && opts.accentSide === 'left') {
        ctx.fillStyle = opts.accent;
        ctx.fillRect(x, y + cut, 3, h - cut * 2);
    }
    if (opts.accent && opts.accentSide === 'top') {
        ctx.fillStyle = opts.accent;
        ctx.fillRect(x + cut, y, w - cut * 2, 2);
    }
    if (opts.accent && opts.accentSide === 'bottom') {
        ctx.fillStyle = opts.accent;
        ctx.fillRect(x + cut, y + h - 2, w - cut * 2, 2);
    }
}

/* ================================================================== */
/*  Exported Types                                                     */
/* ================================================================== */

export type MatchShareData =
    | { game: 'bedwars'; factors: BedWarsMatchFactors; playerName?: string; mapName?: string; gameMode?: string; gameType?: string; ecid?: string; sessionId?: string; totalPlayers?: number; startTime?: string; topItems?: Array<{ name: string; count: number }> }
    | { game: 'skywars'; factors: SwMatchFactors;     playerName?: string; mapName?: string; gameMode?: string; gameType?: string; ecid?: string; sessionId?: string; totalPlayers?: number; startTime?: string; topItems?: Array<{ name: string; count: number }> };

/* ================================================================== */
/*  Main Generator                                                     */
/* ================================================================== */

export async function generateMatchShareImage(data: MatchShareData): Promise<string> {
    await document.fonts.ready;

    const S   = 2;
    const W   = 1080;
    const H   = 1920;
    const PAD = 72;
    const LX  = PAD;
    const RX  = W - PAD;
    const CW  = W - PAD * 2;
    const CUT = 18;

    const canvas = document.createElement('canvas');
    canvas.width  = W * S;
    canvas.height = H * S;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas not supported');
    ctx.scale(S, S);

    /* ---- Derived data ---- */
    const rating     = data.factors.rating;
    const bwF        = data.game === 'bedwars' ? data.factors as BedWarsMatchFactors : null;
    const swF        = data.game === 'skywars' ? data.factors as SwMatchFactors     : null;
    if (!bwF && !swF) {
        throw new Error('Unsupported match share game');
    }
    const swFactors  = swF ?? ({} as SwMatchFactors);
    const isWin      = bwF ? bwF.winDetail === 'Victory' : swFactors.isWin;
    const theme: ThemeConfig = data.game === 'bedwars' ? SHARE_THEME_BEDWARS : SHARE_THEME_SKYWARS;
    const highlights = getHighlights(data.factors, data.game);
    const matchId    = data.sessionId ? '#' + data.sessionId.slice(-6).toUpperCase() : '';
    const modeLabel  = data.game === 'bedwars' ? 'BEDWARS' : 'SKYWARS';

    /* ================================================================ */
    /*  BACKGROUND                                                       */
    /* ================================================================ */

    ctx.fillStyle = '#08090c';
    ctx.fillRect(0, 0, W, H);

    try {
        const bg = await loadImg(theme.bg);
        const bgAspect = bg.width / bg.height;
        const cvAspect = W / H;
        let bW: number, bH: number, bX: number, bY: number;
        if (bgAspect > cvAspect) {
            bH = H * 1.02; bW = bH * bgAspect; bX = (W - bW) / 2; bY = (H - bH) / 2;
        } else {
            bW = W * 1.02; bH = bW / bgAspect; bX = (W - bW) / 2; bY = (H - bH) / 2;
        }
        ctx.save();
        ctx.filter = 'brightness(0.76) saturate(1.08) contrast(1.08)';
        ctx.drawImage(bg, bX, bY, bW, bH);
        ctx.restore();
    } catch { /* skip */ }

    // Directional overlay: left dense, right transparent
    const ovH = ctx.createLinearGradient(0, 0, W, 0);
    ovH.addColorStop(0.00, 'rgba(5,8,12,0.92)');
    ovH.addColorStop(0.48, 'rgba(5,8,12,0.70)');
    ovH.addColorStop(1.00, 'rgba(5,8,12,0.38)');
    ctx.fillStyle = ovH;
    ctx.fillRect(0, 0, W, H);

    // Vertical gradient - lighter at bottom to show more background
    const ovV = ctx.createLinearGradient(0, 0, 0, H);
    ovV.addColorStop(0.00, 'rgba(5,8,12,0.10)');
    ovV.addColorStop(0.70, 'rgba(5,8,12,0.40)');
    ovV.addColorStop(1.00, 'rgba(5,8,12,0.64)');
    ctx.fillStyle = ovV;
    ctx.fillRect(0, 0, W, H);

    // Left accent stripe
    ctx.fillStyle = theme.theme + '18';
    ctx.fillRect(0, 0, 6, H);

    /* ================================================================ */
    /*  S1 - MATCH HEADER  (90px)                                       */
    /* ================================================================ */

    let cursorY = PAD;

    drawText(ctx, 'EaseCation', LX, cursorY + 18, {
        size: 16, weight: '800', color: 'rgba(255,255,255,0.55)', font: FONT_NUM,
    });
    drawText(ctx, 'MATCH RECAP', LX, cursorY + 38, {
        size: 12, weight: '700', color: 'rgba(255,255,255,0.22)', font: FONT_NUM,
    });

    if (matchId) {
        drawText(ctx, matchId, RX, cursorY + 14, {
            size: 16, weight: '700', color: theme.theme + '80', align: 'right', font: FONT_NUM,
        });
    }
    const dateStr = data.startTime
        ? new Date(data.startTime).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })
        : '';
    const playerStr = data.totalPlayers ? data.totalPlayers + ' \u4eba' : '';
    const metaParts = [dateStr, playerStr].filter(Boolean).join('  |  ');
    if (metaParts) {
        drawText(ctx, metaParts, RX, cursorY + 38, {
            size: 12, weight: '600', color: 'rgba(255,255,255,0.28)', align: 'right', font: FONT_NUM,
        });
    }

    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(LX, cursorY + 56, CW, 1);

    cursorY += 72;

    /* ================================================================ */
    /*  S2 - PLAYER IDENTITY  (170px)                                   */
    /* ================================================================ */

    const playerY = cursorY;

    const avS = 72;
    const avX = LX + 4;
    const avY = playerY + 8;
    if (data.ecid) {
        try {
            const url = BACKEND_DOMAIN + '/ec/gamedata/avatar?ecid=' + encodeURIComponent(data.ecid) + '&frame=true&size=96';
            const av  = await loadImg(url);
            cutRect(ctx, avX, avY, avS, avS, 10);
            ctx.save(); ctx.clip(); ctx.drawImage(av, avX, avY, avS, avS); ctx.restore();
        } catch { /* no avatar */ }
    }
    cutRect(ctx, avX, avY, avS, avS, 10);
    ctx.strokeStyle = theme.theme + '30';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const ptx = avX + avS + 18;

    drawText(ctx, data.playerName || 'Player', ptx, avY + 28, {
        size: 34, weight: '800', color: '#f0f0f0',
    });
    drawText(ctx, formatGameName(data.gameType || ''), ptx, avY + 54, {
        size: 16, weight: '600', color: '#9ca3af',
    });
    const mapName = fmtMap(data.mapName);
    if (mapName) {
        drawText(ctx, mapName, ptx, avY + 74, {
            size: 14, weight: '400', color: '#6b7280',
        });
    }

    // Result badge
    const rText  = isWin ? '\u80dc\u5229' : (swF && swF.rank > 0 ? '\u7b2c' + swF.rank + '\u540d' : '\u5931\u8d25');
    const rColor = isWin ? theme.theme : '#94a3b8';
    ctx.font = '700 18px ' + FONT_CN;
    const rW = ctx.measureText(rText).width + 28;
    const rH = 34;
    const rX = RX - rW;
    const rY = avY + 6;
    cutRect(ctx, rX, rY, rW, rH, 7);
    ctx.fillStyle   = isWin ? theme.themeSoft : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = isWin ? theme.theme + '40' : 'rgba(255,255,255,0.08)';
    ctx.lineWidth   = 1;
    ctx.stroke();
    drawText(ctx, rText, rX + rW / 2, rY + 22, {
        size: 18, weight: '700', color: rColor, align: 'center',
    });

    if (swF && swF.rank > 0) {
        const rkT = '#' + swF.rank;
        ctx.font = '700 16px ' + FONT_NUM;
        const rkW = ctx.measureText(rkT).width + 20;
        const rkX = rX - rkW - 8;
        cutRect(ctx, rkX, rY, rkW, rH, 7);
        ctx.fillStyle   = 'rgba(255,255,255,0.04)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth   = 1;
        ctx.stroke();
        drawText(ctx, rkT, rkX + rkW / 2, rY + 22, {
            size: 16, weight: '700', color: 'rgba(255,255,255,0.55)', align: 'center', font: FONT_NUM,
        });
    }

    cursorY = playerY + 110;
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(LX, cursorY, CW, 1);
    cursorY += 16;

    /* ================================================================ */
    /*  S3 - RATING PANEL  (310px)                                      */
    /* ================================================================ */

    const ratingY = cursorY;
    const ratingH = 290;

    drawPanel(ctx, LX, ratingY, CW, ratingH, CUT, {
        bg: 'rgba(255,255,255,0.02)',
        border: 'rgba(255,255,255,0.06)',
    });

    // Top accent line
    ctx.fillStyle = theme.theme;
    ctx.fillRect(LX + CUT, ratingY, CW - CUT * 2, 2);

    // Left vertical bar
    ctx.fillStyle = theme.theme;
    ctx.fillRect(LX, ratingY + 24, 4, 120);

    drawText(ctx, 'RATING', LX + 18, ratingY + 32, {
        size: 12, weight: '700', color: 'rgba(255,255,255,0.22)', font: FONT_NUM,
    });

    // Rating number
    ctx.save();
    ctx.shadowColor = theme.theme + '40';
    ctx.shadowBlur  = 48;
    drawText(ctx, rating.toFixed(2), LX + 18, ratingY + 152, {
        size: 128, weight: '800', color: '#f0f0f0', font: FONT_NUM,
    });
    ctx.restore();

    // Right column
    const sRX = LX + 480;
    drawText(ctx, getRatingLabel(rating), sRX, ratingY + 90, {
        size: 42, weight: '800', color: theme.theme, font: FONT_CN,
    });
    drawText(ctx, getPlaystyle(data.factors, data.game), sRX, ratingY + 130, {
        size: 24, weight: '600', color: '#9ca3af', font: FONT_CN,
    });

    const summary = buildSummary(data.factors, data.game);
    drawText(ctx, summary, LX + 18, ratingY + 200, {
        size: 17, weight: '400', color: '#6b7280', font: FONT_CN,
    });

    // Angular bracket decoration
    ctx.strokeStyle = theme.theme + '25';
    ctx.lineWidth   = 1.5;
    ctx.beginPath();
    ctx.moveTo(LX + CW - 60, ratingY + 14);
    ctx.lineTo(LX + CW - 14, ratingY + 14);
    ctx.lineTo(LX + CW - 14, ratingY + 60);
    ctx.stroke();

    cursorY = ratingY + ratingH + 14;

    /* ================================================================ */
    /*  S4 - STATS GRID  (260px)                                        */
    /* ================================================================ */

    const statsY = cursorY;
    const gap    = 10;
    const cardW  = (CW - gap * 2) / 3;
    const cardH1 = 92;
    const cardH2 = 78;
    const cardCut = 16;

    const row1: Array<{ en: string; cn: string; val: string; color: string }> = bwF
        ? [
            { en: 'KILLS',  cn: '\u51fb\u6740', val: String(bwF.kills),          color: '#f0f0f0' },
            { en: 'DEATHS', cn: '\u6b7b\u4ea1', val: String(bwF.deaths),         color: '#a1a1aa' },
            { en: 'BEDS',   cn: '\u62c6\u5e8a', val: String(bwF.bedsDestroyed),  color: bwF.bedsDestroyed > 0 ? theme.theme : '#71717a' },
        ]
        : [
            { en: 'RANK',   cn: '\u6392\u540d', val: '#' + swFactors.rank,            color: swFactors.rank <= 3 ? theme.theme : '#f0f0f0' },
            { en: 'KILLS',  cn: '\u51fb\u6740', val: String(swFactors.kills),         color: '#f0f0f0' },
            { en: 'DEATHS', cn: '\u6b7b\u4ea1', val: String(swFactors.deaths),        color: '#a1a1aa' },
        ];

    const row2: Array<{ en: string; cn: string; val: string; color: string }> = bwF
        ? [
            { en: 'KDA',     cn: 'KDA',   val: bwF.kda.toFixed(1),              color: '#f0f0f0' },
            { en: 'ASSISTS', cn: '\u52a9\u653b', val: String(bwF.assists),       color: '#a1a1aa' },
            { en: 'STREAK',  cn: '\u8fde\u6740', val: String(bwF.streak),        color: theme.theme },
        ]
        : [
            { en: 'KDA',      cn: 'KDA',       val: swFactors.kda.toFixed(1),         color: '#f0f0f0' },
            { en: 'DAMAGE',   cn: '\u4f24\u5bb3', val: swFactors.damageDealt > 0 ? String(Math.round(swFactors.damageDealt)) : '\u2014', color: '#a1a1aa' },
            { en: 'STREAK',   cn: '\u8fde\u6740', val: String(swFactors.maxStreak),    color: theme.theme },
        ];

    row1.forEach((m, i) => {
        const mx = LX + i * (cardW + gap);
        drawPanel(ctx, mx, statsY, cardW, cardH1, cardCut, {
            bg: 'rgba(255,255,255,0.035)', border: 'rgba(255,255,255,0.08)',
        });
        drawText(ctx, m.en, mx + cardW / 2, statsY + 20, {
            size: 10, weight: '700', color: 'rgba(255,255,255,0.30)', align: 'center', font: FONT_NUM,
        });
        drawText(ctx, m.val, mx + cardW / 2, statsY + 58, {
            size: 40, weight: '800', color: m.color, align: 'center', font: FONT_NUM,
        });
        drawText(ctx, m.cn, mx + cardW / 2, statsY + 80, {
            size: 12, weight: '500', color: 'rgba(255,255,255,0.22)', align: 'center', font: FONT_CN,
        });
    });

    const r2Y = statsY + cardH1 + gap;
    row2.forEach((m, i) => {
        const mx = LX + i * (cardW + gap);
        drawPanel(ctx, mx, r2Y, cardW, cardH2, cardCut, {
            bg: 'rgba(255,255,255,0.025)', border: 'rgba(255,255,255,0.06)',
        });
        drawText(ctx, m.en, mx + cardW / 2, r2Y + 18, {
            size: 10, weight: '700', color: 'rgba(255,255,255,0.25)', align: 'center', font: FONT_NUM,
        });
        drawText(ctx, m.val, mx + cardW / 2, r2Y + 50, {
            size: 34, weight: '800', color: m.color, align: 'center', font: FONT_NUM,
        });
        drawText(ctx, m.cn, mx + cardW / 2, r2Y + 70, {
            size: 11, weight: '500', color: 'rgba(255,255,255,0.18)', align: 'center', font: FONT_CN,
        });
    });

    cursorY = r2Y + cardH2 + 18;

    /* ================================================================ */
    /*  S5 - HIGHLIGHTS  (120px)                                        */
    /* ================================================================ */

    const hlY = cursorY;

    if (highlights.length > 0) {
        drawText(ctx, 'HIGHLIGHTS', LX + 2, hlY, {
            size: 11, weight: '700', color: 'rgba(255,255,255,0.20)', font: FONT_NUM,
        });

        let hlx = LX + 2;
        const hlTagY = hlY + 14;

        highlights.forEach((hl) => {
            const tagCut = 6;
            ctx.font = '600 17px ' + FONT_CN;
            const tw = ctx.measureText(hl).width + 24;
            const th = 34;

            cutRect(ctx, hlx, hlTagY, tw, th, tagCut);
            ctx.fillStyle = 'transparent';
            ctx.fill();
            ctx.strokeStyle = theme.theme + '50';
            ctx.lineWidth   = 1;
            ctx.stroke();

            ctx.fillStyle = theme.theme;
            ctx.fillRect(hlx, hlTagY + tagCut, 3, th - tagCut * 2);

            drawText(ctx, hl, hlx + 15, hlTagY + 22, {
                size: 17, weight: '600', color: theme.theme, font: FONT_CN,
            });
            hlx += tw + 10;
        });
    }

    cursorY = hlY + 66;

    /* ================================================================ */
    /*  S6 - TACTICAL IMPACT PANEL  (300px)                             */
    /* ================================================================ */

    const tiY = cursorY;
    const tiH = 280;

    // Panel
    drawPanel(ctx, LX, tiY, CW, tiH, CUT, {
        bg: 'rgba(8,12,18,0.50)',
        border: 'rgba(255,255,255,0.10)',
    });

    // Left accent bar
    ctx.fillStyle = theme.theme;
    ctx.fillRect(LX, tiY + 28, 3, 72);

    // Title
    drawText(ctx, 'MATCH IMPACT', LX + 16, tiY + 22, {
        size: 11, weight: '700', color: 'rgba(255,255,255,0.25)', font: FONT_NUM,
    });

    // Impact index tag
    drawText(ctx, 'IMPACT-01', RX - 8, tiY + 22, {
        size: 10, weight: '600', color: theme.theme + 'aa', align: 'right', font: FONT_NUM,
    });

    // Top line
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(LX + 16, tiY + 32, CW - 32, 1);

    // Grid: 2 columns
    const tiGridX = LX + 16;
    const tiGridW = (CW - 48) / 2;
    const tiCol2X = tiGridX + tiGridW + 16;
    const tiRowTop = tiY + 48;
    const tiRowH = 100;

    if (bwF) {
        // ---- BEDWARS: 4 quadrants ----
        // Col 1 Row 1: OBJECTIVE
        drawImpactItem(ctx, tiGridX, tiRowTop, tiGridW, theme,
            'OBJECTIVE', '\u63a8\u8fdb',
            bwF.bedsDestroyed >= 1 ? '\u62c6\u5e8a ' + bwF.bedsDestroyed : '\u672a\u62c6\u5e8a',
            bwF.objectiveFactor >= 1.10 ? '\u63a8\u8fdb\u8282\u594f\u5f3a' : '\u8282\u594f\u4e00\u822c',
        );
        // Col 2 Row 1: ECONOMY
        drawImpactItem(ctx, tiCol2X, tiRowTop, tiGridW, theme,
            'ECONOMY', '\u8d44\u6e90',
            '\u8d44\u6e90\u4ef7\u503c ' + bwF.resourceValue,
            bwF.economyFactor >= 1.10 ? '\u8d44\u6e90\u8fd0\u8425\u4f18\u79c0' : '\u8d44\u6e90\u4e00\u822c',
        );
        // Col 1 Row 2: SURVIVAL
        drawImpactItem(ctx, tiGridX, tiRowTop + tiRowH, tiGridW, theme,
            'SURVIVAL', '\u751f\u5b58',
            bwF.liveMinutes.toFixed(1) + ' \u5206\u949f',
            bwF.survivalFactor >= 1.0 ? '\u751f\u5b58\u7a33\u5b9a' : '\u751f\u5b58\u504f\u77ed',
        );
        // Col 2 Row 2: LOADOUT (if data available)
        if (data.topItems && data.topItems.length > 0) {
            const topNames = data.topItems.slice(0, 3).map(t => t.name).join('\u3001');
            drawImpactItem(ctx, tiCol2X, tiRowTop + tiRowH, tiGridW, theme,
                'LOADOUT', '\u8d2d\u4e70',
                topNames,
                '\u4e70\u5165 ' + data.topItems.reduce((s, t) => s + t.count, 0) + ' \u4ef6',
            );
        } else {
            // Hide LOADOUT, extend SURVIVAL to full width or show extra stat
            drawImpactItem(ctx, tiCol2X, tiRowTop + tiRowH, tiGridW, theme,
                'COMBAT', '\u6218\u6597',
                bwF.kills + ' \u51fb\u6740 / ' + bwF.deaths + ' \u6b7b\u4ea1',
                'KDA ' + bwF.kda.toFixed(1),
            );
        }
    } else if (swF) {
        // ---- SKYWARS: 4 quadrants ----
        // Col 1 Row 1: RANK
        drawImpactItem(ctx, tiGridX, tiRowTop, tiGridW, theme,
            'RANK', '\u6392\u540d',
            '#' + swF.rank + ' / ' + swF.totalPlayers + ' \u4eba',
            swF.rank <= 3 ? '\u6392\u540d\u8868\u73b0\u7a81\u51fa' : '\u6392\u540d\u7a33\u5b9a',
        );
        // Col 2 Row 1: COMBAT
        drawImpactItem(ctx, tiCol2X, tiRowTop, tiGridW, theme,
            'COMBAT', '\u6218\u6597',
            swF.kills + ' \u51fb\u6740 / KDA ' + swF.kda.toFixed(1),
            swF.maxStreak >= 3 ? '\u8fde\u6740 ' + swF.maxStreak : '\u6218\u6597\u4e00\u822c',
        );
        // Col 1 Row 2: SURVIVAL
        drawImpactItem(ctx, tiGridX, tiRowTop + tiRowH, tiGridW, theme,
            'SURVIVAL', '\u751f\u5b58',
            swF.liveMinutes.toFixed(1) + ' \u5206\u949f',
            swF.survivalFactor >= 1.0 ? '\u751f\u5b58\u4e13\u5bb6' : '\u751f\u5b58\u504f\u77ed',
        );
        // Col 2 Row 2: DAMAGE (hide if 0)
        if (swF.damageDealt > 0) {
            drawImpactItem(ctx, tiCol2X, tiRowTop + tiRowH, tiGridW, theme,
                'DAMAGE', '\u4f24\u5bb3',
                Math.round(swF.damageDealt) + ' \u603b\u4f24\u5bb3',
                swF.damageDealt >= 200 ? '\u4f24\u5bb3\u7a81\u51fa' : '\u4f24\u5bb3\u4e00\u822c',
            );
        } else {
            drawImpactItem(ctx, tiCol2X, tiRowTop + tiRowH, tiGridW, theme,
                'SPECIAL', '\u7279\u6b8a',
                swF.firstBlood ? '\u9996\u6740' : '\u65e0\u7279\u6b8a\u64cd\u4f5c',
                swF.firstBlood ? '\u9996\u6740\u51fb\u6740' : '\u5e38\u89c4',
            );
        }
    }

    cursorY = tiY + tiH + 14;

    /* ================================================================ */
    /*  S7 - PERFORMANCE BREAKDOWN  (430px+)                            */
    /* ================================================================ */

    const bdY = cursorY;

    drawText(ctx, 'PERFORMANCE BREAKDOWN', LX, bdY, {
        size: 12, weight: '700', color: 'rgba(255,255,255,0.22)', font: FONT_NUM,
    });
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(LX, bdY + 14, CW, 1);

    const bdData = bwF
        ? [
            { cn: '\u80dc\u8d1f', en: 'WIN',       v: bwF.winFactor },
            { cn: '\u6218\u6597', en: 'COMBAT',    v: bwF.combatFactor },
            { cn: '\u63a8\u8fdb', en: 'OBJECTIVE', v: bwF.objectiveFactor },
            { cn: '\u8d44\u6e90', en: 'ECONOMY',   v: bwF.economyFactor },
            { cn: '\u751f\u5b58', en: 'SURVIVAL',  v: bwF.survivalFactor },
            { cn: '\u534f\u4f5c', en: 'TEAM',      v: bwF.teamworkFactor },
        ]
        : [
            { cn: '\u6392\u540d', en: 'RANK',      v: swFactors.rankFactor },
            { cn: '\u6218\u6597', en: 'COMBAT',    v: swFactors.combatFactor },
            { cn: '\u4f24\u5bb3', en: 'DAMAGE',    v: swFactors.damageFactor },
            { cn: '\u751f\u5b58', en: 'SURVIVAL',  v: swFactors.survivalFactor },
            { cn: '\u8d44\u6e90', en: 'RESOURCE',  v: swFactors.resourceFactor },
            { cn: '\u7279\u6b8a', en: 'SPECIAL',   v: swFactors.specialFactor },
        ];

    const bdRowH = 58;
    const barMaxW = 340;
    const barH    = 6;
    const barCut  = 2;
    const bTop    = bdY + 32;

    bdData.forEach((f, i) => {
        const fy = bTop + i * bdRowH;

        // Left accent indicator
        const ic = f.v >= 1.15 ? theme.theme
            : f.v >= 1.00 ? 'rgba(255,255,255,0.28)'
            : f.v >= 0.85 ? 'rgba(255,255,255,0.18)'
            : '#f59e0b';
        ctx.fillStyle = ic;
        ctx.fillRect(LX, fy + 8, 3, 24);

        // EN label (small uppercase)
        drawText(ctx, f.en, LX + 14, fy + 16, {
            size: 9, weight: '700', color: 'rgba(255,255,255,0.22)', font: FONT_NUM,
        });
        // CN label
        drawText(ctx, f.cn, LX + 14, fy + 38, {
            size: 16, weight: '600', color: 'rgba(255,255,255,0.48)', font: FONT_CN,
        });

        // Value
        drawText(ctx, f.v.toFixed(2), LX + 110, fy + 34, {
            size: 24, weight: '800', color: '#f0f0f0', font: FONT_NUM,
        });

        // Bar track
        const barX = LX + 200;
        const barY2 = fy + 26;
        rrect(ctx, barX, barY2, barMaxW, barH, barCut);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fill();

        // Bar fill
        const ratio = Math.min(Math.max(f.v / 1.6, 0), 1);
        if (ratio > 0) {
            const fw = Math.max(barMaxW * ratio, barH);
            rrect(ctx, barX, barY2, fw, barH, barCut);
            ctx.fillStyle = f.v >= 0.95 ? theme.theme : '#f59e0b';
            ctx.fill();
        }

        // Quality label
        const ql = f.v >= 1.15 ? '\u4f18\u79c0'
            : f.v >= 1.00 ? '\u826f\u597d'
            : f.v >= 0.85 ? '\u7a33\u5b9a'
            : f.v >= 0.70 ? '\u504f\u4f4e'
            : '\u5f85\u63d0\u5347';
        const qc = f.v >= 1.15 ? theme.theme
            : f.v >= 1.00 ? 'rgba(255,255,255,0.38)'
            : f.v >= 0.85 ? 'rgba(255,255,255,0.26)'
            : '#f59e0b';
        drawText(ctx, ql, barX + barMaxW + 14, fy + 34, {
            size: 14, weight: '600', color: qc, font: FONT_CN,
        });

        // Separator
        if (i < bdData.length - 1) {
            ctx.fillStyle = 'rgba(255,255,255,0.025)';
            ctx.fillRect(LX, fy + bdRowH - 1, CW, 1);
        }
    });

    cursorY = bTop + bdData.length * bdRowH + 16;

    /* ================================================================ */
    /*  S8 - BOTTOM HUD DECORATIONS                                     */
    /* ================================================================ */

    // Fill any remaining space with subtle decorations
    const decorTop = cursorY;
    const decorBot = H - PAD;

    if (decorBot - decorTop > 40) {
        // Dotted grid background
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        const gridStep = 28;
        for (let gx = LX; gx < RX; gx += gridStep) {
            for (let gy = decorTop; gy < decorBot; gy += gridStep) {
                ctx.fillRect(gx, gy, 1, 1);
            }
        }

        // HUD horizontal line with segments
        const lineY = decorBot - 36;
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(LX, lineY, 80, 1);
        ctx.fillRect(LX + 90, lineY, 200, 1);
        ctx.fillRect(LX + 300, lineY, 4, 4);
        ctx.fillRect(LX + 310, lineY, 120, 1);
        ctx.fillRect(LX + 440, lineY, 4, 4);
        ctx.fillRect(LX + 450, lineY, CW - 450 + PAD, 1);

        // Small node squares
        ctx.fillStyle = theme.theme + '30';
        ctx.fillRect(LX + 300, lineY - 1, 6, 6);
        ctx.fillRect(LX + 440, lineY - 1, 6, 6);
    }

    // Right-bottom angled color block
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = theme.theme;
    ctx.beginPath();
    ctx.moveTo(RX - 180, decorBot - 70);
    ctx.lineTo(RX, decorBot - 70);
    ctx.lineTo(RX, decorBot);
    ctx.lineTo(RX - 220, decorBot);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Left-bottom vertical mode text
    ctx.save();
    ctx.translate(LX + 18, decorBot - 10);
    ctx.rotate(-Math.PI / 2);
    drawText(ctx, modeLabel, 0, 0, {
        size: 11, weight: '800', color: 'rgba(255,255,255,0.10)', font: FONT_NUM,
    });
    ctx.restore();

    /* ================================================================ */
    /*  FOOTER                                                          */
    /* ================================================================ */

    const footerY = H - PAD + 4;

    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(LX, footerY - 20, CW, 1);

    ctx.textAlign = 'center';
    ctx.font = '400 13px ' + FONT_CN;
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillText('Rating \u6839\u636e\u672c\u5c40\u6570\u636e\u4f30\u7b97\uff0c\u4ec5\u4f9b\u4e2a\u4eba\u53c2\u8003', W / 2, footerY - 2);
    ctx.font = '700 11px ' + FONT_NUM;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillText('EASECATION PLAYER PROFILE', W / 2, footerY + 18);
    ctx.textAlign = 'left';

    return canvas.toDataURL('image/png', 0.95);
}

/* ================================================================== */
/*  Impact item drawer                                                 */
/* ================================================================== */

function drawImpactItem(
    ctx: CanvasRenderingContext2D,
    x: number, y: number, w: number,
    theme: ThemeConfig,
    code: string, label: string,
    value: string, desc: string,
) {
    // Top separator
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, y, w, 1);

    // Code label (theme color)
    drawText(ctx, code, x, y + 20, {
        size: 13, weight: '600', color: theme.theme + 'cc', font: FONT_NUM,
    });

    // CN label
    drawText(ctx, label, x, y + 40, {
        size: 14, weight: '600', color: 'rgba(255,255,255,0.55)', font: FONT_CN,
    });

    // Value (main data)
    drawText(ctx, value, x, y + 64, {
        size: 20, weight: '800', color: '#f0f0f0', font: FONT_CN,
    });

    // Description
    drawText(ctx, desc, x, y + 86, {
        size: 15, weight: '500', color: '#a1a1aa', font: FONT_CN,
    });
}

/* ================================================================== */
/*  Summary text builder                                               */
/* ================================================================== */

function buildSummary(f: BedWarsMatchFactors | SwMatchFactors, game: string): string {
    const parts: string[] = [];
    if (game === 'bedwars') {
        const b = f as BedWarsMatchFactors;
        if (b.objectiveFactor >= 1.10) parts.push('\u63a8\u8fdb');
        if (b.economyFactor >= 1.10)   parts.push('\u8d44\u6e90');
        if (b.survivalFactor >= 1.10)  parts.push('\u751f\u5b58');
        if (b.combatFactor >= 1.10)    parts.push('\u6218\u6597');
    } else {
        const w = f as SwMatchFactors;
        if (w.combatFactor >= 1.10)   parts.push('\u6218\u6597');
        if (w.damageFactor >= 1.10)   parts.push('\u4f24\u5bb3');
        if (w.survivalFactor >= 1.10) parts.push('\u751f\u5b58');
        if (w.resourceFactor >= 1.10) parts.push('\u8d44\u6e90');
    }
    return parts.length > 0
        ? parts.join('\u3001') + '\u8868\u73b0\u7a81\u51fa\uff0c\u6574\u4f53\u63a5\u8fd1\u57fa\u51c6\u3002'
        : '\u5404\u9879\u6570\u636e\u63a5\u8fd1\u57fa\u51c6\u6c34\u5e73\u3002';
}

/* ================================================================== */
/*  Download helper                                                    */
/* ================================================================== */

export function downloadShareImage(dataUrl: string, filename: string = 'match-recap.png') {
    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
