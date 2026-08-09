/**
 * Format game type identifiers into display names
 */

import { playerRecordLang } from './playerRecordLang';

const GAME_NAME_MAP: Record<string, string> = {
    bedwars: 'gameNames.bedwars',
    bw: 'gameNames.bedwars',
    bedwars_remake: 'gameNames.bedwars',
    'bedwars-remake-crazy': 'gameNames.bedwarsCrazy',
    bedwars_remake_crazy: 'gameNames.bedwarsCrazy',
    'bedwars-remake-oneblock': 'gameNames.bedwarsOneblock',
    bedwars_remake_oneblock: 'gameNames.bedwarsOneblock',
    'bedwars-remake': 'gameNames.bedwars',
    sw: 'gameNames.skywars',
    skywars: 'gameNames.skywars',
    mm: 'gameNames.murdermystery',
    murdermystery: 'gameNames.murdermystery',
    buhc: 'gameNames.buhc',
    builduhc: 'gameNames.buhc',
    rl: 'gameNames.runelegend',
    runelegend: 'gameNames.runelegend',
    mw: 'gameNames.monsterwar',
    monsterwar: 'gameNames.monsterwar',
    sg: 'gameNames.survivalgames',
    survivalgames: 'gameNames.survivalgames',
    parkour: 'gameNames.parkour',
    pit: 'gameNames.pit',
    walls: 'gameNames.walls',
    zvs: 'gameNames.zvs',
    lobby: 'gameNames.lobby',
    fb: 'gameNames.fb',
    football: 'gameNames.football',
    mb: 'gameNames.mb',
    drop: 'gameNames.drop',
    hunt: 'gameNames.hunt',
    boom: 'gameNames.boom',
    colour: 'gameNames.colorParty',
    color: 'gameNames.colorParty',
    miniwalls: 'gameNames.miniwalls',
    grave: 'gameNames.grave',
    labour: 'gameNames.labour',
    increase: 'gameNames.increase',
    buhc_sword: 'gameNames.buhcSword',
    buhc_nor: 'gameNames.buhcNormal',
    buhc_combo: 'gameNames.buhcCombo',
    buhc_arrow: 'gameNames.buhcArrow',
    buhc_team: 'gameNames.buhcTeam',
    'buhc-sword': 'gameNames.buhcSword',
    'buhc-nor': 'gameNames.buhcNormal',
    'buhc-combo': 'gameNames.buhcCombo',
    'buhc-arrow': 'gameNames.buhcArrow',
    'buhc-team': 'gameNames.buhcTeam',
    bedwars_4teams: 'gameNames.bedwars4Teams',
    bedwars_12teams: 'gameNames.bedwars12Teams',
    bedwars_mini: 'gameNames.bedwarsMini',
    'bedwars-mini': 'gameNames.bedwarsMini',
    bedwars_crazy_exp: 'gameNames.bedwarsCrazyExp',
    'bedwars-cutoff': 'gameNames.bedwarsCutoff',
    'bedwars-4teams': 'gameNames.bedwars4Teams',
    'bedwars-remake-due': 'gameNames.bedwarsDue',
    'bedwars-remake-solo': 'gameNames.bedwarsSolo',
    'bedwars-remake-4v4': 'gameNames.bedwars4v4',
    'bedwars-12teams': 'gameNames.bedwars12Teams',
    'bedwars-crazy': 'gameNames.bedwarsCrazyExp',
    'sw-single': 'gameNames.swSingle',
    sw_single: 'gameNames.swSingle',
    'sw-team': 'gameNames.swTeam',
    sw_team: 'gameNames.swTeam',
    'sw-team-2': 'gameNames.swTeam2',
    sw_team_2: 'gameNames.swTeam2',
    disasters: 'gameNames.disasters',
    ze: 'gameNames.ze',
    mw_duel: 'gameNames.mwDuel',
    'color-party': 'gameNames.colorParty',
    color_party: 'gameNames.colorParty',
};

const GAME_COLOR_MAP: Record<string, string> = {
    bedwars: '#1890ff', bw: '#1890ff', bedwars_remake: '#1890ff', 'bedwars-remake': '#1890ff',
    sw: '#52c41a', skywars: '#52c41a', 'sw-single': '#52c41a', sw_single: '#52c41a',
    'sw-team': '#389e0d', sw_team: '#389e0d', 'sw-team-2': '#389e0d', sw_team_2: '#389e0d',
    mm: '#f5222d', murdermystery: '#f5222d',
    buhc: '#fa8c16', builduhc: '#fa8c16', buhc_sword: '#fa8c16', buhc_nor: '#fa8c16',
    buhc_combo: '#d46b08', buhc_arrow: '#d48806', buhc_team: '#ad6800',
    'buhc-sword': '#fa8c16', 'buhc-nor': '#fa8c16', 'buhc-combo': '#d46b08',
    'buhc-arrow': '#d48806', 'buhc-team': '#ad6800',
    rl: '#722ed1', runelegend: '#722ed1',
    mw: '#eb2f96', monsterwar: '#eb2f96', mw_duel: '#eb2f96',
    sg: '#13c2c2', survivalgames: '#13c2c2',
    parkour: '#2f54eb', pit: '#faad14', walls: '#a0d911', zvs: '#ff4d4f', lobby: '#8c8c8c',
    fb: '#1d39c4', football: '#096dd9', mb: '#08979c', drop: '#389e0d',
    hunt: '#531dab', boom: '#cf1322', colour: '#d4380d', color: '#d4380d',
    miniwalls: '#c41d7f', grave: '#614700', labour: '#874d00', increase: '#ad6800',
    'color-party': '#d4380d', color_party: '#d4380d',
    disasters: '#f5222d', ze: '#22c55e',
    'bedwars-4teams': '#1890ff', 'bedwars-12teams': '#096dd9',
    'bedwars-remake-due': '#1890ff', 'bedwars-remake-solo': '#0050b3',
    'bedwars-remake-4v4': '#096dd9', 'bedwars-remake-crazy': '#003a8c',
    bedwars_4teams: '#1890ff', bedwars_12teams: '#096dd9', bedwars_mini: '#1890ff',
    'bedwars-mini': '#1890ff', bedwars_crazy_exp: '#0050b3',
};

export function formatGameName(gameType: string): string {
    if (!gameType) return '-';
    const key = gameType.toLowerCase();
    const nameKey = GAME_NAME_MAP[key] || GAME_NAME_MAP[key.replace(/-/g, '_')];
    return nameKey ? playerRecordLang(nameKey) : gameType;
}

export function getGameColor(gameType: string): string {
    if (!gameType) return '#8c8c8c';
    const key = gameType.toLowerCase();
    return GAME_COLOR_MAP[key] || GAME_COLOR_MAP[key.replace(/-/g, '_')] || '#8c8c8c';
}
