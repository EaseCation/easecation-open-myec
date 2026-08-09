import { describe, expect, it } from '@jest/globals';
import { gLang } from '@common/language';
import {
    AnnualReportFacts,
    buildAnnualGameStats,
    getAnnualClaimedTitle,
    getAnnualReportYear,
    getAnnualSharePayload,
    getCurrentUtcPlus8Year,
    getUtcPlus8DateParts,
    getAnnualYearTitleData,
    normalizeAnnualReportFacts,
    toAnnualYearTitleOrNull,
    toNonNegativeAnnualMetric,
} from '../pages/annual-report/annualReportFacts';

const reportFacts: AnnualReportFacts = {
    replayTotalCount: 0,
    replayMostPlayedMap: '',
    replayOverwatchCount: 0,
    versusRank: 0,
    versusRankName: gLang('annualReport.rankUnranked'),
    casualRank: 0,
    casualRankName: gLang('annualReport.rankUnranked'),
    currentEcCoin: 0,
    currentDiamond: 0,
    currentPoint: 0,
    rechargeCount: 0,
    friendCount: 0,
    teammateGames: 0,
    bestTeammate: gLang('annualReport.none'),
};

describe('annualReportFacts', () => {
    it(gLang('spec.annualReportUnavailableFacts'), () => {
        const facts = normalizeAnnualReportFacts(reportFacts, {
            gameStats: {
                replayStats: {
                    replayTotalCount: null,
                    replayMostPlayedMap: null,
                    replayOverwatchCount: null,
                },
            },
            rankData: { s8VersusRank: null, s8CasualRank: null },
            currencyData: {
                currentEcCoin: null,
                currentDiamond: null,
                currentPoint: null,
                rechargeCount: null,
            },
            socialData: {
                friendCount: null,
                teamCount: null,
                mostTeammateName: null,
                mostTeammateEcid: null,
            },
        });

        expect(facts).toMatchObject({
            replayTotalCount: null,
            replayMostPlayedMap: null,
            replayOverwatchCount: null,
            versusRank: null,
            versusRankName: null,
            casualRank: null,
            casualRankName: null,
            currentEcCoin: null,
            currentDiamond: null,
            currentPoint: null,
            rechargeCount: null,
            friendCount: null,
            teammateGames: null,
            bestTeammate: null,
        });
    });

    it(gLang('spec.annualReportKnownZeroFacts'), () => {
        const facts = normalizeAnnualReportFacts(reportFacts, {
            gameStats: {
                replayStats: {
                    replayTotalCount: 0,
                    replayMostPlayedMap: '',
                    replayOverwatchCount: 0,
                },
            },
            rankData: {
                s8VersusRank: { score: 0 },
                s8CasualRank: { score: 0 },
            },
            currencyData: {
                currentEcCoin: 0,
                currentDiamond: 0,
                currentPoint: 0,
                rechargeCount: 0,
            },
            socialData: {
                friendCount: 0,
                teamCount: 0,
                mostTeammateName: '',
                mostTeammateEcid: '',
            },
        });

        expect(facts).toMatchObject({
            replayTotalCount: 0,
            replayOverwatchCount: 0,
            versusRank: 0,
            casualRank: 0,
            currentEcCoin: 0,
            currentDiamond: 0,
            currentPoint: 0,
            rechargeCount: 0,
            friendCount: 0,
            teammateGames: 0,
            bestTeammate: null,
        });
        expect(toNonNegativeAnnualMetric(null)).toBeNull();
        expect(toNonNegativeAnnualMetric('')).toBeNull();
        expect(toNonNegativeAnnualMetric(false)).toBeNull();
    });

    it(gLang('spec.annualReportUtcPlus8Registration'), () => {
        expect(getUtcPlus8DateParts('2019-12-31T16:00:00.000Z')).toMatchObject({
            year: 2020,
            month: 1,
            day: 1,
        });
        expect(getCurrentUtcPlus8Year(new Date('2019-12-31T16:00:00.000Z'))).toBe(2020);
    });

    it(gLang('spec.annualReportGameTotals'), () => {
        const stats = buildAnnualGameStats(
            {
                totalGames: 12,
                totalWins: 4,
                totalKills: 38,
                gameModeStats: [
                    { game: 'alpha', ENTER: 8, WIN: 3, KILL: 30 },
                    { game: 'beta', ENTER: 6, WIN: 5, KILL: 20 },
                ],
            },
            gLang('annualReport.unknown'),
            game => game
        );

        expect(stats).toMatchObject({
            totalGames: 12,
            totalWins: 4,
            totalKills: 38,
        });
        expect(
            buildAnnualGameStats(undefined, gLang('annualReport.unknown'), game => game)
        ).toEqual({
            totalGames: null,
            totalWins: null,
            totalKills: null,
            favoriteMode: null,
            favoriteModeGames: null,
            favoriteModeWinRate: null,
            favoriteModeMaxKills: null,
        });
    });

    it(gLang('spec.annualReportGameEnter'), () => {
        const stats = buildAnnualGameStats(
            {
                gameModeStats: [
                    { game: 'alpha', ENTER: 2, WIN: 9, KILL: 30 },
                    { game: 'beta', ENTER: 6, WIN: 1, KILL: 1 },
                ],
            },
            gLang('annualReport.unknown'),
            game => game
        );

        expect(stats).toMatchObject({
            totalGames: 8,
            totalWins: 10,
            totalKills: 31,
            favoriteMode: 'beta',
            favoriteModeGames: 6,
            favoriteModeMaxKills: 1,
        });
    });

    it(gLang('spec.annualReportGameLegacyFallback'), () => {
        const stats = buildAnnualGameStats(
            {
                gameModeStats: [
                    { game: 'wins-only', WIN: 2, KILL: 0 },
                    { game: 'kills-only', WIN: 0, KILL: 5 },
                ],
            },
            gLang('annualReport.unknown'),
            game => game
        );

        expect(stats).toMatchObject({
            totalGames: 3,
            totalWins: 2,
            totalKills: 5,
            favoriteMode: 'wins-only',
            favoriteModeGames: 2,
        });
    });

    it('keeps explicitly unavailable game metrics unavailable', () => {
        const stats = buildAnnualGameStats(
            {
                totalGames: 1,
                totalWins: null,
                totalKills: null,
                gameModeStats: [{ game: 'alpha', ENTER: 1, WIN: null, KILL: null }],
            },
            gLang('annualReport.unknown'),
            game => game
        );

        expect(stats).toMatchObject({
            totalGames: 1,
            totalWins: null,
            totalKills: null,
            favoriteMode: 'alpha',
            favoriteModeGames: 1,
            favoriteModeMaxKills: null,
        });
    });

    it(gLang('spec.annualReportTitleUnavailable'), () => {
        const data = getAnnualYearTitleData({
            title: null,
            claimed: false,
            unavailableReason: gLang('spec.annualReportUnavailableTitleReason'),
        });

        expect(data).toEqual({
            title: null,
            claimed: false,
            unavailableReason: gLang('spec.annualReportUnavailableTitleReason'),
        });
        expect(toAnnualYearTitleOrNull({ key: 'missing-fields' })).toBeNull();
    });

    it(gLang('spec.annualReportTitleComplete'), () => {
        const title = {
            key: 'steady-player',
            name: gLang('spec.annualReportFixtureTitleName'),
            description: gLang('spec.annualReportFixtureTitleDescription'),
            prefix: gLang('spec.annualReportFixtureTitlePrefix'),
        };

        expect(toAnnualYearTitleOrNull(title)).toEqual(title);
    });

    it(gLang('spec.annualReportClaimEnvelope'), () => {
        const title = {
            key: 'steady-player',
            name: gLang('spec.annualReportFixtureTitleName'),
            description: gLang('spec.annualReportFixtureTitleDescription'),
            prefix: gLang('spec.annualReportFixtureTitlePrefix'),
        };

        expect(getAnnualClaimedTitle({ EPF_code: 200, data: title })).toEqual(title);
        expect(getAnnualClaimedTitle({ EPF_code: 500, data: title })).toBeNull();
        expect(getAnnualClaimedTitle({ data: { title } })).toBeNull();
    });

    it(gLang('spec.annualReportShareEnvelope'), () => {
        const payload = getAnnualSharePayload({
            EPF_code: 200,
            data: {
                data: { 'basic-info': { ecid: 'PlayerA' } },
                aiEvaluation: gLang('spec.annualReportFixtureEvaluation'),
                type: 'all',
                year: 2025,
            },
        });

        expect(payload).toEqual({
            sections: { 'basic-info': { ecid: 'PlayerA' } },
            aiEvaluation: gLang('spec.annualReportFixtureEvaluation'),
            type: 'all',
            year: 2025,
        });
    });

    it(gLang('spec.annualReportYearResolution'), () => {
        const beforeAnnualBoundary = new Date('2025-11-30T15:59:59.999Z');
        const afterAnnualBoundary = new Date('2025-11-30T16:00:00.000Z');

        expect(getAnnualReportYear('2023', afterAnnualBoundary)).toBe(2023);
        expect(getAnnualReportYear(null, beforeAnnualBoundary)).toBe(2024);
        expect(getAnnualReportYear('invalid', afterAnnualBoundary)).toBe(2025);
    });
});
