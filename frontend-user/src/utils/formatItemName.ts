/**
 * Format raw merchandise/item IDs into human-readable names
 */

import { playerRecordLang } from './playerRecordLang';
import { formatGameName } from './formatGameName';

const ITEM_NAME_MAP: Record<string, string> = {
    'key.bedwars-remake': 'itemNames.keyBedwars',
    'key.sw': 'itemNames.keySkywars',
    'key.mm': 'itemNames.keyMurderMystery',
    'key.rl3': 'itemNames.keyRuneLegend',
    'key.buhc': 'itemNames.keyBuhc',
    'key.mw': 'itemNames.keyMegaWalls',
    'vip.ticket.trial.vip4': 'itemNames.vip4Trial',
    'vip.ticket.trial.vip3': 'itemNames.vip3Trial',
    'vip.ticket.trial.vip2': 'itemNames.vip2Trial',
    'vip.ticket.trial.vip1': 'itemNames.vip1Trial',
    'farm.boost.fertilizer': 'itemNames.farmFertilizerBoost',
    'farm.boost.water': 'itemNames.farmWaterBoost',
    exc_game_fertilizer_reward: 'itemNames.farmFertilizerReward',
    'general.coin': 'itemNames.ecCoin',
    'general.diamond': 'itemNames.diamond',
    'general.exp': 'itemNames.exp',
    'sw.coin': 'itemNames.skywarsCoin',
    'rl.coin': 'itemNames.runeLegendCoin',
    'passcard.ticket': 'itemNames.passcardTicket',
    'passcard.credits': 'itemNames.passcardCredits',
    currency_free_credits_redirect: 'itemNames.rewardCredits',
    commodity_fallback: 'itemNames.rewardCredits',
    free_credits: 'itemNames.rewardCredits',
    free_credit: 'itemNames.rewardCredits',
    reward_credits: 'itemNames.rewardCredits',
    credits: 'itemNames.credits',
    credit: 'itemNames.credits',
    coin: 'itemNames.ecCoin',
    coins: 'itemNames.ecCoin',
    diamond: 'itemNames.diamond',
    diamonds: 'itemNames.diamond',
    'pass.s10': 'itemNames.passCredits',
    'pass.s9': 'itemNames.passCredits',
    'pass.s8': 'itemNames.passCredits',
    'addition.ticket.exp': 'itemNames.expAddition',
    'addition.ticket.coin': 'itemNames.coinAddition',
    'addition.ticket.rank_anti': 'itemNames.rankAnti',
    'addition.ticket.rank_double': 'itemNames.rankDouble',
    temporary: 'itemNames.temporary',
};

function tryGameName(prefix: string): string | null {
    const gameName = formatGameName(prefix);
    return gameName === prefix ? null : gameName;
}

export function formatItemName(raw: string): { name: string; isFormatted: boolean } {
    if (!raw) return { name: '-', isFormatted: false };
    const colonIdx = raw.indexOf(':');
    let itemId = raw;
    let suffix = '';
    if (colonIdx > 0) {
        itemId = raw.substring(0, colonIdx);
        const afterColon = raw.substring(colonIdx + 1);
        const num = Number(afterColon);
        if (Number.isFinite(num) && num > 0 && num < 1000000) suffix = ' ' + afterColon;
    }
    const mappedKey = ITEM_NAME_MAP[itemId];
    if (mappedKey) {
        const params =
            mappedKey === 'itemNames.passCredits'
                ? { season: itemId.replace(/^pass\.s?/i, '').toUpperCase() }
                : undefined;
        return { name: playerRecordLang(mappedKey, params) + suffix, isFormatted: true };
    }
    if (itemId.match(/^pass\.s?\d+$/i)) {
        const season = itemId.replace(/^pass\.s?/i, '').toUpperCase();
        return {
            name: playerRecordLang('itemNames.passCredits', { season }) + suffix,
            isFormatted: true,
        };
    }
    const dotIdx = itemId.lastIndexOf('.');
    if (dotIdx > 0 && /^\d+$/.test(itemId.substring(dotIdx + 1))) {
        const baseItem = formatItemName(itemId.substring(0, dotIdx));
        if (baseItem.isFormatted) {
            return { name: baseItem.name + suffix, isFormatted: true };
        }
    }
    if (itemId.startsWith('key.')) {
        const game = itemId.substring(4);
        const gn = tryGameName(game);
        return {
            name: playerRecordLang('itemNames.keySuffix', { game: gn || game }) + suffix,
            isFormatted: true,
        };
    }
    if (itemId.startsWith('ornament.')) {
        const slot = itemId.substring(9).split('.')[0];
        const slotName = playerRecordLang(`ornamentSlots.${slot}`);
        return {
            name:
                playerRecordLang('itemNames.ornamentSuffix', {
                    slot: slotName === `playerRecord.ornamentSlots.${slot}` ? slot : slotName,
                }) + suffix,
            isFormatted: true,
        };
    }
    if (itemId.startsWith('deathshow.')) {
        return { name: playerRecordLang('itemNames.deathshow') + suffix, isFormatted: true };
    }
    if (itemId.startsWith('pet.'))
        return { name: playerRecordLang('itemNames.pet') + suffix, isFormatted: true };
    for (const p of ['sw', 'mm', 'bedwars', 'mw', 'rl', 'buhc']) {
        if (itemId.startsWith(p + '.')) {
            const sub = itemId.substring(p.length + 1);
            const gn = tryGameName(p) || p;
            return { name: gn + ' ' + sub + suffix, isFormatted: true };
        }
    }
    if (itemId.startsWith('exc_game_')) {
        return { name: itemId.substring(9).replace(/_/g, ' ') + suffix, isFormatted: true };
    }
    return { name: raw, isFormatted: false };
}

export function displayItemName(raw: string): string {
    return formatItemName(raw).name;
}
