import { gLang } from '@common/language';

const translated = (key: string): string | null => {
    const value = gLang(key);
    return value && value !== key ? value : null;
};

const SCORE_TOP_KEY_ALIASES: Record<string, string> = {
    scoreTopBedbreak: 'scoreTop.scoreTypeBed',
    scoreTopBed: 'scoreTop.scoreTypeBed',
    scoreTopDestroy: 'scoreTop.scoreTypeDestroy',
    scoreTopCrystal: 'scoreTop.scoreTypeCrystal',
    scoreTopScore: 'scoreTop.scoreTypeScore',
    scoreTopKill: 'scoreTop.scoreTypeKill',
    scoreTopDeath: 'scoreTop.scoreTypeDeath',
    scoreTopPoints: 'scoreTop.scoreTypePoints',
    scoreTopTime: 'scoreTop.scoreTypeTime',
    scoreTopWin: 'scoreTop.scoreTypeWin',
    scoreTopHeroKill: 'scoreTop.scoreTypeHeroKill',
    scoreTopKillerKill: 'scoreTop.scoreTypeKillerKill',
    scoreTopFinalKill: 'scoreTop.scoreTypeFinalKill',
    scoreTopDefendKill: 'scoreTop.scoreTypeHomeKill',
    scoreTopHomeKill: 'scoreTop.scoreTypeHomeKill',
    scoreTopWitherKill: 'scoreTop.scoreTypeWither',
    scoreTopWither: 'scoreTop.scoreTypeWither',
    scoreTopParkour100: 'scoreTop.scoreTypeBaige',
    scoreTopBaige: 'scoreTop.scoreTypeBaige',
    scoreTopParkourChimney: 'scoreTop.scoreTypeYancong',
    scoreTopYancong: 'scoreTop.scoreTypeYancong',
    scoreTopDaily: 'scoreTop.deadlineDay',
    scoreTopWeekly: 'scoreTop.deadlineWeek',
    scoreTopMonthly: 'scoreTop.deadlineMonth',
    scoreTopYearly: 'scoreTop.deadlineYear',
    scoreTopTotal: 'scoreTop.deadlineForever',
};

const GAME_KEY_ALIASES: Record<string, string> = {
    bedwars_team: 'bedwars',
    builduhc: 'buhc',
    build_uhc: 'buhc',
    score_name_increase: 'increase',
    score_name_labour: 'labour',
    sw_pc: 'sw',
    buhc_nor_match: 'buhc_nor',
};

const SCORE_TYPE_ALIASES: Record<string, string> = {
    BEDWARS_BED: 'BED',
    BEDWARS_BED_PC: 'PC_BED',
    BEDWARS_CRYSTAL: 'CRYSTAL',
    BOOM_DESTROY: 'DESTROY',
    FINAL_KILL_PC: 'PC_FINAL_KILL',
    KILL_PC: 'PC_KILL',
    MINIWALLS_WITHER: 'WITHER',
    MW_COIN: 'COIN',
    MW_COIN_PC: 'PC_COIN',
    MW_WITHER: 'WITHER',
    MW_WITHER_PC: 'PC_WITHER',
    SCORE_PC: 'PC_SCORE',
    WIN_PC: 'PC_WIN',
};

export const translateMaybeLangKey = (value?: string | null): string | null => {
    if (!value) return null;
    const direct = translated(value);
    if (direct) return direct;

    const alias =
        SCORE_TOP_KEY_ALIASES[value] || SCORE_TOP_KEY_ALIASES[value.split('.').pop() || ''];
    if (alias) return translated(alias);

    if (/^[a-zA-Z0-9_.-]+$/.test(value) && !value.includes('.')) {
        return translated(`scoreTop.${value}`) || translated(`game.${value.replace(/-/g, '_')}`);
    }

    return null;
};

const normalizeGameKey = (value?: string | null): string | null => {
    if (!value) return null;
    const normalized = value
        .trim()
        .replace(/^game\.name\./i, '')
        .replace(/^score\.name\./i, 'score_name_')
        .replace(/\([^)]*\)/g, '')
        .replace(/[.-]/g, '_')
        .replace(/__+/g, '_')
        .replace(/^_|_$/g, '')
        .toLowerCase();
    return GAME_KEY_ALIASES[normalized] || normalized || null;
};

const translateGame = (value?: string | null): string | null => {
    const direct = translateMaybeLangKey(value);
    if (direct) return direct;
    const normalized = normalizeGameKey(value);
    return normalized ? translated(`game.${normalized}`) : null;
};

const normalizeScoreType = (value?: string | null): string | null => {
    if (!value) return null;
    const normalized = value
        .trim()
        .replace(/^game\.score\.type\./i, '')
        .replace(/[.-]/g, '_')
        .replace(/__+/g, '_')
        .replace(/^_|_$/g, '')
        .toUpperCase();
    return SCORE_TYPE_ALIASES[normalized] || normalized || null;
};

export const getScoreTopGameLabel = (
    game?: string | null,
    fallbackText?: string | null
): string => {
    const fallback = translateGame(fallbackText);
    if (fallback) return fallback;
    if (fallbackText && !/^[a-zA-Z0-9_.-]+$/.test(fallbackText)) return fallbackText;
    if (!game) return '';

    return translateGame(game) || fallbackText || game;
};

export const getScoreTopTypeLabel = (
    game: string | undefined | null,
    scoreType?: string | null,
    fallbackText?: string | null
): string => {
    const fallback = translateMaybeLangKey(fallbackText);
    if (fallback) return fallback;
    const fallbackIsDisplayText = fallbackText && !/^[a-zA-Z0-9_.-]+$/.test(fallbackText);
    if (fallbackIsDisplayText) return fallbackText;
    if (!scoreType) return '';

    const normalizedScoreType = normalizeScoreType(fallbackText) || normalizeScoreType(scoreType);
    if (!normalizedScoreType) return fallbackText || scoreType;
    const isPc = normalizedScoreType.startsWith('PC_');
    const normalized = isPc ? normalizedScoreType.slice(3) : normalizedScoreType;
    const labels: Record<string, string> = {
        BED: gLang('scoreTop.scoreTypeBed'),
        BEDBREAK: gLang('scoreTop.scoreTypeBed'),
        DESTROY: gLang('scoreTop.scoreTypeDestroy'),
        CRYSTAL: gLang('scoreTop.scoreTypeCrystal'),
        KILL: game === 'fb' ? gLang('scoreTop.scoreTypeScore') : gLang('scoreTop.scoreTypeKill'),
        DEATH: gLang('scoreTop.scoreTypeDeath'),
        SCORE: gLang('scoreTop.scoreTypePoints'),
        POINTS: gLang('scoreTop.scoreTypePoints'),
        COIN: gLang('scoreTop.scoreTypeCoin'),
        DIAMOND: gLang('scoreTop.scoreTypeDiamond'),
        EXP: gLang('scoreTop.scoreTypeExp'),
        ONLINE: gLang('scoreTop.scoreTypeOnline'),
        TIME: gLang('scoreTop.scoreTypeTime'),
        WIN: gLang('scoreTop.scoreTypeWin'),
        HERO_KILL: gLang('scoreTop.scoreTypeHeroKill'),
        KILLER_KILL: gLang('scoreTop.scoreTypeKillerKill'),
        FINAL_KILL: gLang('scoreTop.scoreTypeFinalKill'),
        HOME_KILL: gLang('scoreTop.scoreTypeHomeKill'),
        DEFEND_KILL: gLang('scoreTop.scoreTypeHomeKill'),
        WITHER: gLang('scoreTop.scoreTypeWither'),
        WITHER_KILL: gLang('scoreTop.scoreTypeWither'),
        BAIGE: gLang('scoreTop.scoreTypeBaige'),
        YANCONG: gLang('scoreTop.scoreTypeYancong'),
    };

    const label =
        labels[normalized] || translateMaybeLangKey(scoreType) || fallbackText || scoreType;
    return isPc && label ? `${gLang('scoreTop.platform.pc')} · ${label}` : label;
};

export const getScoreTopDeadlineLabel = (deadlineType?: string | null): string => {
    if (!deadlineType) return '';
    const normalized = deadlineType.replace(/[-\s]/g, '_').toUpperCase();
    const labels: Record<string, string> = {
        DAY: gLang('scoreTop.deadlineDay'),
        DAILY: gLang('scoreTop.deadlineDay'),
        WEEK: gLang('scoreTop.deadlineWeek'),
        WEEKLY: gLang('scoreTop.deadlineWeek'),
        MONTH: gLang('scoreTop.deadlineMonth'),
        MONTHLY: gLang('scoreTop.deadlineMonth'),
        YEAR: gLang('scoreTop.deadlineYear'),
        YEARLY: gLang('scoreTop.deadlineYear'),
        FOREVER: gLang('scoreTop.deadlineForever'),
        TOTAL: gLang('scoreTop.deadlineForever'),
    };

    return labels[normalized] || translateMaybeLangKey(deadlineType) || deadlineType;
};
