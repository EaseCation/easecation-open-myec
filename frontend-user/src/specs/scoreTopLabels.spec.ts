import { describe, expect, it } from '@jest/globals';
import { gLang } from '@common/language';

import { getScoreTopGameLabel, getScoreTopTypeLabel } from '../utils/scoreTopLabels';

describe('scoreTopLabels', () => {
    it('translates the canonical game keys returned by ECAPI score configuration', () => {
        expect(getScoreTopGameLabel('bedwars-remake', 'game.name.bedwars.remake')).toBe(
            gLang('game.bedwars_remake')
        );
        expect(getScoreTopGameLabel('sw-single', 'game.name.sw-single')).toBe(
            gLang('game.sw_single')
        );
        expect(getScoreTopGameLabel('buhc_nor(match)', 'game.name.buhc_nor')).toBe(
            gLang('game.buhc_nor')
        );
        expect(getScoreTopGameLabel('increase', 'score.name.increase')).toBe(
            gLang('game.increase')
        );
        expect(getScoreTopGameLabel('fb.solo')).toBe(gLang('game.fb_solo'));
        expect(getScoreTopGameLabel('Builduhc')).toBe(gLang('game.buhc'));
        expect(getScoreTopGameLabel('bedwars')).toBe(gLang('game.bedwars'));
        expect(getScoreTopGameLabel('bedwars-remake')).toBe(gLang('game.bedwars_remake'));
        expect(getScoreTopGameLabel('bedwars-crazy-exp')).toBe(
            gLang('game.bedwars_crazy_exp')
        );
        expect(getScoreTopGameLabel('bedwars-mini')).toBe(gLang('game.bedwars_mini'));
        expect(getScoreTopGameLabel('bedwars-4teams')).toBe(gLang('game.bedwars_4teams'));
        expect(getScoreTopGameLabel('bedwars-12teams')).toBe(gLang('game.bedwars_12teams'));
    });

    it('translates canonical score types and retains the PC platform qualifier', () => {
        expect(
            getScoreTopTypeLabel('bedwars-remake', 'PC-KILL', 'game.score.type.final-kill-pc')
        ).toBe(`${gLang('scoreTop.platform.pc')} · ${gLang('scoreTop.scoreTypeFinalKill')}`);
        expect(getScoreTopTypeLabel('bedwars-remake', 'BED', 'game.score.type.bedwars.bed')).toBe(
            gLang('scoreTop.scoreTypeBed')
        );
        expect(getScoreTopTypeLabel('increase', 'COIN')).toBe(gLang('scoreTop.scoreTypeCoin'));
    });
});
