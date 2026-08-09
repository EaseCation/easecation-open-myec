import { gLang } from '@common/language';
import diamondIconUrl from '../../assets/replay/diamond.png';
import diamondAxeIconUrl from '../../assets/replay/diamond-axe-kill.png';
import diamondPickaxeIconUrl from '../../assets/replay/diamond-pickaxe-kill.png';
import diamondSwordIconUrl from '../../assets/replay/diamond-sword.png';
import emeraldIconUrl from '../../assets/replay/emerald.png';
import blazeRodIconUrl from '../../assets/replay/blaze-rod-kill.png';
import bowKillIconUrl from '../../assets/replay/bow-kill.png';
import fireChargeIconUrl from '../../assets/replay/fire-charge-kill.png';
import fishingRodIconUrl from '../../assets/replay/fishing-rod-kill.png';
import goldSwordIconUrl from '../../assets/replay/gold-sword.png';
import ironAxeIconUrl from '../../assets/replay/iron-axe-kill.png';
import ironPickaxeIconUrl from '../../assets/replay/iron-pickaxe-kill.png';
import ironSwordIconUrl from '../../assets/replay/iron-sword.png';
import netheriteSwordIconUrl from '../../assets/replay/netherite-sword-kill.png';
import redBedIconUrl from '../../assets/replay/red-bed.png';
import shearsIconUrl from '../../assets/replay/shears-kill.png';
import shopIconUrl from '../../assets/replay/shop.png';
import stoneAxeIconUrl from '../../assets/replay/stone-axe-kill.png';
import stonePickaxeIconUrl from '../../assets/replay/stone-pickaxe-kill.png';
import stoneSwordIconUrl from '../../assets/replay/stone-sword.png';
import teamWipeIconUrl from '../../assets/replay/team-wipe.png';
import tntKillIconUrl from '../../assets/replay/tnt-kill.png';
import woodenAxeIconUrl from '../../assets/replay/wooden-axe-kill.png';
import woodenPickaxeIconUrl from '../../assets/replay/wooden-pickaxe-kill.png';
import woodenSwordIconUrl from '../../assets/replay/wooden-sword.png';

export type ReplayEventVisual = {
    iconSrc: string | null;
    tone: string;
    label: string;
};

const normalizeId = (id?: string | null): string => (id || '').toLowerCase();

const eventLabel = (key: string): string => gLang(`tacticalAnalysis.replayLabels.${key}`);

const getWeaponVisual = (item: string): ReplayEventVisual => {
    if (item.includes('tnt')) return { iconSrc: tntKillIconUrl, tone: '#e34332', label: 'TNT' };
    if (item.includes('fire_charge') || item.includes('fireball')) return { iconSrc: fireChargeIconUrl, tone: '#d56b20', label: eventLabel('fire') };
    if (item.includes('blaze_rod')) {
        return { iconSrc: blazeRodIconUrl, tone: '#f2a62f', label: gLang('replayViewer.weapon.blazeRod') };
    }
    if (item.includes('fishing_rod')) {
        return { iconSrc: fishingRodIconUrl, tone: '#9b6a3d', label: gLang('replayViewer.weapon.fishingRod') };
    }
    if (item.includes('shears')) {
        return { iconSrc: shearsIconUrl, tone: '#bec6c8', label: gLang('replayViewer.weapon.shears') };
    }
    if (item.includes('bow') || item.includes('crossbow') || item.includes('arrow')) {
        return {
            iconSrc: bowKillIconUrl,
            tone: '#9b6a3d',
            label: item.includes('crossbow') ? gLang('replayViewer.weapon.crossbow') : gLang('replayViewer.weapon.bow'),
        };
    }
    if (item.includes('netherite_')) {
        return {
            iconSrc: netheriteSwordIconUrl,
            tone: '#5d536d',
            label: gLang('replayViewer.weapon.netheriteSword'),
        };
    }
    if (item.includes('wooden_axe')) {
        return { iconSrc: woodenAxeIconUrl, tone: '#a06a35', label: gLang('replayViewer.weapon.woodenAxe') };
    }
    if (item.includes('stone_axe')) {
        return { iconSrc: stoneAxeIconUrl, tone: '#9ba19d', label: gLang('replayViewer.weapon.stoneAxe') };
    }
    if (item.includes('iron_axe')) {
        return { iconSrc: ironAxeIconUrl, tone: '#cbd5d2', label: gLang('replayViewer.weapon.ironAxe') };
    }
    if (item.includes('diamond_axe')) {
        return { iconSrc: diamondAxeIconUrl, tone: '#68d4e8', label: gLang('replayViewer.weapon.diamondAxe') };
    }
    if (item.includes('wooden_pickaxe')) {
        return { iconSrc: woodenPickaxeIconUrl, tone: '#a06a35', label: eventLabel('woodPickaxe') };
    }
    if (item.includes('stone_pickaxe')) {
        return { iconSrc: stonePickaxeIconUrl, tone: '#9ba19d', label: eventLabel('stonePickaxe') };
    }
    if (item.includes('iron_pickaxe')) {
        return { iconSrc: ironPickaxeIconUrl, tone: '#cbd5d2', label: eventLabel('ironPickaxe') };
    }
    if (item.includes('diamond_pickaxe')) {
        return { iconSrc: diamondPickaxeIconUrl, tone: '#68d4e8', label: eventLabel('diamondPickaxe') };
    }
    if (item.includes('wooden_')) return { iconSrc: woodenSwordIconUrl, tone: '#a06a35', label: eventLabel('wood') };
    if (item.includes('stone_')) return { iconSrc: stoneSwordIconUrl, tone: '#9ba19d', label: eventLabel('stone') };
    if (item.includes('iron_')) return { iconSrc: ironSwordIconUrl, tone: '#cbd5d2', label: eventLabel('iron') };
    if (item.includes('gold_') || item.includes('golden_')) return { iconSrc: goldSwordIconUrl, tone: '#e3aa24', label: eventLabel('gold') };
    if (item.includes('diamond_')) return { iconSrc: diamondSwordIconUrl, tone: '#68d4e8', label: eventLabel('diamondShort') };
    if (item.includes('sword') || item.includes('axe') || item.includes('pickaxe')) {
        return { iconSrc: stoneSwordIconUrl, tone: '#aeb5b2', label: eventLabel('weapon') };
    }
    return { iconSrc: null, tone: '#c9d2da', label: eventLabel('kill') };
};

export const getReplayEventVisual = (type?: string | null, itemId?: string | null): ReplayEventVisual => {
    const eventType = normalizeId(type);
    const item = normalizeId(itemId);

    if (eventType.includes('bed')) {
        return { iconSrc: redBedIconUrl, tone: '#d94f52', label: eventLabel('bed') };
    }

    if (eventType.includes('team')) {
        return { iconSrc: teamWipeIconUrl, tone: '#b05cff', label: eventLabel('teamWipe') };
    }

    if (eventType.includes('kill') || eventType === 'first_blood') {
        return getWeaponVisual(item);
    }

    if (item.includes('emerald') || eventType.includes('shop')) {
        return { iconSrc: emeraldIconUrl, tone: '#3fd083', label: eventLabel('emerald') };
    }

    if (item.includes('diamond')) {
        return { iconSrc: diamondIconUrl, tone: '#67d5ed', label: eventLabel('diamond') };
    }

    if (eventType.includes('lead')) {
        return { iconSrc: shopIconUrl, tone: '#d99c38', label: eventLabel('comeback') };
    }

    return { iconSrc: null, tone: '#c9d2da', label: eventLabel('event') };
};
