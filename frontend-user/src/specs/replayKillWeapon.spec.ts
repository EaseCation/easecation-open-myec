import { describe, expect, it } from '@jest/globals';
import { gLang } from '@common/language';
import { formatWeaponName, getKillWeaponAtEvent } from '../pages/replay/replayViewer.utils';

const swordTimeline = [
    {
        playerId: 'killer',
        changes: [{ tick: 0, mainHandName: 'minecraft:iron_sword' }],
    },
];

describe('getKillWeaponAtEvent', () => {
    it('prefers TNT damage metadata over the killer’s held sword', () => {
        expect(
            getKillWeaponAtEvent(
                { tick: 20, type: 'player_kill', label: 'TNT explosion', actor: 'killer' },
                swordTimeline
            )
        ).toBe('minecraft:tnt');
    });

    it('recognizes fireball and arrow kills before falling back to the held item', () => {
        expect(
            getKillWeaponAtEvent(
                { tick: 20, type: 'player_kill', label: 'killed by fireball', actor: 'killer' },
                swordTimeline
            )
        ).toBe('minecraft:fire_charge');
        expect(
            getKillWeaponAtEvent(
                { tick: 20, type: 'player_kill', label: 'killed by arrow', actor: 'killer' },
                swordTimeline
            )
        ).toBe('minecraft:bow');
    });

    it('uses an explicit weapon item from newer replay parsers', () => {
        expect(
            getKillWeaponAtEvent(
                {
                    tick: 20,
                    type: 'player_kill',
                    label: 'player kill',
                    actor: 'killer',
                    itemId: 'minecraft:diamond_sword',
                },
                swordTimeline
            )
        ).toBe('minecraft:diamond_sword');
    });

    it('recognizes BedWars utility weapons and their localized names', () => {
        expect(
            getKillWeaponAtEvent(
                { tick: 20, type: 'player_kill', label: gLang('replayViewer.weaponAlias.knockbackStick'), actor: 'killer' },
                swordTimeline
            )
        ).toBe('minecraft:blaze_rod');
        expect(
            getKillWeaponAtEvent(
                { tick: 20, type: 'player_kill', label: gLang('replayViewer.weaponAlias.shears'), actor: 'killer' },
                swordTimeline
            )
        ).toBe('minecraft:shears');
        expect(formatWeaponName('minecraft:blaze_rod')).toBe(gLang('replayViewer.weapon.blazeRod'));
        expect(formatWeaponName('minecraft:shears')).toBe(gLang('replayViewer.weapon.shears'));
    });

    it('formats the requested axes and pickaxes in Chinese', () => {
        expect(formatWeaponName('minecraft:wooden_axe')).toBe(gLang('replayViewer.weapon.woodenAxe'));
        expect(formatWeaponName('minecraft:stone_axe')).toBe(gLang('replayViewer.weapon.stoneAxe'));
        expect(formatWeaponName('minecraft:iron_axe')).toBe(gLang('replayViewer.weapon.ironAxe'));
        expect(formatWeaponName('minecraft:diamond_axe')).toBe(gLang('replayViewer.weapon.diamondAxe'));
        expect(formatWeaponName('minecraft:wooden_pickaxe')).toBe(gLang('tacticalAnalysis.replayLabels.woodPickaxe'));
        expect(formatWeaponName('minecraft:stone_pickaxe')).toBe(gLang('tacticalAnalysis.replayLabels.stonePickaxe'));
        expect(formatWeaponName('minecraft:iron_pickaxe')).toBe(gLang('tacticalAnalysis.replayLabels.ironPickaxe'));
        expect(formatWeaponName('minecraft:diamond_pickaxe')).toBe(gLang('tacticalAnalysis.replayLabels.diamondPickaxe'));
    });

    it('normalizes the replay exporter’s Cut Sandstone alias to shears', () => {
        const cutSandstoneTimeline = [
            {
                playerId: 'killer',
                changes: [{ tick: 0, mainHandName: 'minecraft:cut_sandstone' }],
            },
        ];
        expect(
            getKillWeaponAtEvent(
                { tick: 20, type: 'player_kill', label: 'player kill', actor: 'killer' },
                cutSandstoneTimeline
            )
        ).toBe('minecraft:shears');
    });

    it('uses the held item only when no combat source is available', () => {
        expect(
            getKillWeaponAtEvent(
                { tick: 20, type: 'player_kill', label: 'player kill', actor: 'killer' },
                swordTimeline
            )
        ).toBe('minecraft:iron_sword');
    });
});
