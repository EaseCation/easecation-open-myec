import { BACKEND_DOMAIN } from '@common/global';
import type { LeaderboardPlacementsPayload } from '../../../../types/gameData';
import { formatNumber } from '../../../../utils/formatNumber';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import {
    getScoreTopDeadlineLabel,
    getScoreTopGameLabel,
    getScoreTopTypeLabel,
} from '../../../../utils/scoreTopLabels';

const SHARE_WIDTH = 1080;
const MIN_SHARE_HEIGHT = 1920;
const LEFT_RAIL_WIDTH = 280;
const CONTENT_LEFT = 316;
const CONTENT_RIGHT = 1026;
const PUBLIC_SECTION_Y = 1080;
const PUBLIC_HEADER_HEIGHT = 96;
const PUBLIC_ROW_HEIGHT = 92;
const FOOTER_HEIGHT = 220;

const palette = {
    background: '#08090b',
    panel: '#101114',
    rail: '#2a0b0d',
    railDeep: '#15080a',
    primary: '#ff4655',
    orange: '#ff8a00',
    gold: '#ffc857',
    white: '#f7f7f7',
    text: '#dedede',
    muted: '#8d8d92',
    border: 'rgba(255,255,255,0.11)',
};

const fontStack = '"Arial Black", "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
const labelFontStack = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';

const loadCanvasImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
    });

const traceRoundedRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
) => {
    const safeRadius = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + safeRadius, y);
    ctx.lineTo(x + width - safeRadius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + safeRadius);
    ctx.lineTo(x + width, y + height - safeRadius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - safeRadius, y + height);
    ctx.lineTo(x + safeRadius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - safeRadius);
    ctx.lineTo(x, y + safeRadius);
    ctx.quadraticCurveTo(x, y, x + safeRadius, y);
    ctx.closePath();
};

const drawFittedText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number
) => {
    let value = text;
    while (ctx.measureText(value).width > maxWidth && value.length > 1) {
        value = `${value.slice(0, -2)}…`;
    }
    ctx.fillText(value, x, y);
};

const drawCompressedText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    scaleX: number,
    skewX = 0
) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(1, 0, skewX, 1, 0, 0);
    ctx.scale(scaleX, 1);
    ctx.fillText(text, 0, 0);
    ctx.restore();
};

const drawTrackedTextCentered = (
    ctx: CanvasRenderingContext2D,
    text: string,
    centerX: number,
    y: number,
    tracking: number
) => {
    const characters = Array.from(text);
    const widths = characters.map(character => ctx.measureText(character).width);
    const textWidth = widths.reduce((total, width) => total + width, 0);
    let cursorX = centerX - (textWidth + tracking * Math.max(characters.length - 1, 0)) / 2;
    characters.forEach((character, index) => {
        ctx.fillText(character, cursorX, y);
        cursorX += widths[index] + tracking;
    });
};

const drawCrosshair = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,70,85,0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, size * 0.35, 0, Math.PI * 2);
    ctx.moveTo(x - size, y);
    ctx.lineTo(x - size * 0.48, y);
    ctx.moveTo(x + size * 0.48, y);
    ctx.lineTo(x + size, y);
    ctx.moveTo(x, y - size);
    ctx.lineTo(x, y - size * 0.48);
    ctx.moveTo(x, y + size * 0.48);
    ctx.lineTo(x, y + size);
    ctx.stroke();
    ctx.restore();
};

const drawCorner = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    horizontal: 1 | -1,
    vertical: 1 | -1,
    size = 28
) => {
    ctx.beginPath();
    ctx.moveTo(x + horizontal * size, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + vertical * size);
    ctx.stroke();
};

const drawGrid = (ctx: CanvasRenderingContext2D, height: number) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.025)';
    ctx.lineWidth = 1;
    for (let x = LEFT_RAIL_WIDTH; x <= SHARE_WIDTH; x += 52) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
    }
    for (let y = 0; y <= height; y += 52) {
        ctx.beginPath();
        ctx.moveTo(LEFT_RAIL_WIDTH, y);
        ctx.lineTo(SHARE_WIDTH, y);
        ctx.stroke();
    }
    ctx.restore();
};

const drawRail = (ctx: CanvasRenderingContext2D, height: number) => {
    const railGradient = ctx.createLinearGradient(0, 0, LEFT_RAIL_WIDTH, height);
    railGradient.addColorStop(0, palette.rail);
    railGradient.addColorStop(0.5, '#21090b');
    railGradient.addColorStop(1, palette.railDeep);
    ctx.fillStyle = railGradient;
    ctx.fillRect(0, 0, LEFT_RAIL_WIDTH, height);

    ctx.fillStyle = 'rgba(255,70,85,0.16)';
    ctx.fillRect(0, 0, 18, height);

    ctx.fillStyle = 'rgba(112,9,14,0.82)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(118, 0);
    ctx.lineTo(176, 62);
    ctx.lineTo(260, 62);
    ctx.lineTo(260, 575);
    ctx.lineTo(224, 612);
    ctx.lineTo(224, height - 200);
    ctx.lineTo(0, height - 132);
    ctx.closePath();
    ctx.fill();

    const railEdge = ctx.createLinearGradient(0, 0, 0, height);
    railEdge.addColorStop(0, '#ff332f');
    railEdge.addColorStop(0.55, '#ff4655');
    railEdge.addColorStop(1, '#8d1119');
    ctx.fillStyle = railEdge;
    ctx.fillRect(LEFT_RAIL_WIDTH - 4, 0, 4, height);

    ctx.strokeStyle = 'rgba(255,70,85,0.6)';
    ctx.lineWidth = 2;
    drawCorner(ctx, 26, 32, 1, 1, 48);
    drawCorner(ctx, LEFT_RAIL_WIDTH - 24, height - 32, -1, -1, 48);

    ctx.strokeStyle = 'rgba(255,70,85,0.45)';
    ctx.beginPath();
    ctx.moveTo(28, 545);
    ctx.lineTo(206, 545);
    ctx.lineTo(234, 517);
    ctx.lineTo(260, 517);
    ctx.moveTo(38, 780);
    ctx.lineTo(38, 1088);
    ctx.lineTo(76, 1126);
    ctx.lineTo(76, height - 260);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,70,85,0.16)';
    ctx.beginPath();
    ctx.moveTo(40, 875);
    ctx.lineTo(140, 960);
    ctx.lineTo(238, 875);
    ctx.lineTo(238, 950);
    ctx.lineTo(140, 1040);
    ctx.lineTo(40, 950);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,70,85,0.09)';
    ctx.beginPath();
    ctx.moveTo(52, 1000);
    ctx.lineTo(140, 1070);
    ctx.lineTo(226, 1000);
    ctx.lineTo(226, 1070);
    ctx.lineTo(140, 1144);
    ctx.lineTo(52, 1070);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255,70,85,0.72)';
    for (let y = 570; y < height - 250; y += 210) {
        ctx.fillRect(58, y, 96, 3);
        ctx.fillRect(168, y, 38, 3);
        ctx.fillRect(58, y + 13, 9, 9);
    }
    drawCrosshair(ctx, 88, 780, 25);
    drawCrosshair(ctx, 140, height - 330, 22);
};

const drawAvatarFallback = (
    ctx: CanvasRenderingContext2D,
    nickname: string,
    x: number,
    y: number,
    size: number
) => {
    ctx.fillStyle = '#17191d';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = palette.white;
    ctx.font = `800 58px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(nickname.trim().charAt(0).toUpperCase() || '#', x + size / 2, y + size / 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
};

const formatGeneratedAt = (date: Date) => ({
    date: date.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }),
    time: date.toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }),
});

export interface LeaderboardShareCanvasInput {
    data: LeaderboardPlacementsPayload;
    ecid: string;
    nickname: string;
    generatedAt?: Date;
}

export const renderLeaderboardShareCanvas = async ({
    data,
    ecid,
    nickname,
    generatedAt = new Date(),
}: LeaderboardShareCanvasInput): Promise<string> => {
    await document.fonts?.ready;

    const displayName = nickname.trim() || ecid;
    const placements = data.placements ?? [];
    const visibleRowCount = Math.max(placements.length, 1);
    const footerY =
        PUBLIC_SECTION_Y + PUBLIC_HEADER_HEIGHT + visibleRowCount * PUBLIC_ROW_HEIGHT + 74;
    const height = Math.max(MIN_SHARE_HEIGHT, footerY + FOOTER_HEIGHT);
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = SHARE_WIDTH * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.scale(scale, scale);

    const background = ctx.createLinearGradient(LEFT_RAIL_WIDTH, 0, SHARE_WIDTH, height);
    background.addColorStop(0, '#0c0d10');
    background.addColorStop(0.58, palette.background);
    background.addColorStop(1, '#100806');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, SHARE_WIDTH, height);
    drawGrid(ctx, height);
    drawRail(ctx, height);

    const avatarUrl = `${BACKEND_DOMAIN}/ec/gamedata/avatar?ecid=${encodeURIComponent(ecid)}&frame=true&size=256`;
    const assetBase = import.meta.env.BASE_URL;
    const [avatarResult, wordmarkResult, logoResult] = await Promise.allSettled([
        loadCanvasImage(avatarUrl),
        loadCanvasImage(`${assetBase}image/home/myec-handwritten-wordmark-v1-alpha.png`),
        loadCanvasImage(`${assetBase}logo/EaseCation-rank-center.png`),
    ]);

    const avatarX = 44;
    const avatarY = 130;
    const avatarSize = 184;
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.fillRect(avatarX - 18, avatarY - 18, avatarSize + 36, avatarSize + 36);
    ctx.strokeStyle = palette.primary;
    ctx.lineWidth = 3;
    ctx.strokeRect(avatarX - 18, avatarY - 18, avatarSize + 36, avatarSize + 36);
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(avatarX - 8, avatarY - 8, avatarSize + 16, avatarSize + 16);
    if (avatarResult.status === 'fulfilled') {
        ctx.drawImage(avatarResult.value, avatarX, avatarY, avatarSize, avatarSize);
    } else {
        drawAvatarFallback(ctx, displayName, avatarX, avatarY, avatarSize);
    }

    ctx.fillStyle = palette.white;
    ctx.font = `900 36px ${fontStack}`;
    drawFittedText(ctx, displayName, 34, 380, 214);
    ctx.fillStyle = palette.primary;
    ctx.fillRect(34, 400, 190, 3);

    ctx.fillStyle = palette.primary;
    ctx.font = `700 20px ${fontStack}`;
    ctx.fillText('ECID', 34, 464);
    ctx.fillStyle = palette.text;
    ctx.font = `700 24px ${fontStack}`;
    drawFittedText(ctx, ecid, 34, 504, 214);

    const generated = formatGeneratedAt(generatedAt);
    ctx.fillStyle = palette.text;
    ctx.font = `700 22px ${fontStack}`;
    ctx.fillText(generated.date, 34, 666);
    ctx.fillStyle = palette.primary;
    ctx.font = `800 30px ${fontStack}`;
    ctx.fillText(generated.time, 34, 708);

    if (wordmarkResult.status === 'fulfilled') {
        ctx.drawImage(wordmarkResult.value, 386, 42, 568, 228);
    } else {
        ctx.fillStyle = palette.white;
        ctx.font = `800 54px ${fontStack}`;
        ctx.fillText("It's MyEC!!!", 386, 154);
    }
    ctx.fillStyle = palette.white;
    ctx.font = `900 94px ${fontStack}`;
    drawCompressedText(
        ctx,
        playerRecordLang('leaderboard.shareCanvasTitle'),
        CONTENT_LEFT,
        354,
        0.86,
        -0.03
    );
    ctx.fillStyle = palette.orange;
    ctx.fillRect(CONTENT_LEFT, 382, 548, 38);
    ctx.fillStyle = '#111214';
    ctx.font = `900 19px ${fontStack}`;
    ctx.fillText(playerRecordLang('leaderboard.shareCanvasLive'), CONTENT_LEFT + 18, 408);

    ctx.fillStyle = palette.primary;
    ctx.beginPath();
    ctx.moveTo(CONTENT_LEFT + 562, 382);
    ctx.lineTo(CONTENT_LEFT + 610, 382);
    ctx.lineTo(CONTENT_LEFT + 586, 420);
    ctx.lineTo(CONTENT_LEFT + 538, 420);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CONTENT_LEFT, 456);
    ctx.lineTo(CONTENT_RIGHT, 456);
    ctx.stroke();

    ctx.fillStyle = palette.primary;
    ctx.fillRect(CONTENT_LEFT, 488, 9, 82);
    ctx.fillStyle = 'rgba(255,70,85,0.13)';
    ctx.fillRect(CONTENT_LEFT + 9, 488, 22, 82);
    ctx.fillStyle = palette.white;
    ctx.font = `900 42px ${fontStack}`;
    drawCompressedText(
        ctx,
        playerRecordLang('leaderboard.cutoffTitle'),
        CONTENT_LEFT + 46,
        535,
        0.9
    );
    ctx.fillStyle = 'rgba(255,138,0,0.15)';
    traceRoundedRect(ctx, 904, 486, 84, 56, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,138,0,0.5)';
    ctx.stroke();
    ctx.fillStyle = palette.orange;
    ctx.font = `800 24px ${fontStack}`;
    ctx.fillText('S10', 922, 522);

    ctx.fillStyle = palette.muted;
    ctx.font = `700 23px ${fontStack}`;
    ctx.fillText(playerRecordLang('leaderboard.scoreLabel'), CONTENT_LEFT + 46, 584);
    ctx.fillStyle = palette.white;
    ctx.font = `900 34px ${fontStack}`;
    ctx.fillText(data.cutoff ? formatNumber(data.cutoff.score) : '--', CONTENT_LEFT + 114, 586);

    ctx.fillStyle = 'rgba(255,255,255,0.018)';
    ctx.beginPath();
    ctx.moveTo(CONTENT_LEFT + 28, 712);
    ctx.lineTo(CONTENT_LEFT + 286, 584);
    ctx.lineTo(CONTENT_RIGHT, 584);
    ctx.lineTo(CONTENT_RIGHT, 962);
    ctx.lineTo(CONTENT_LEFT + 258, 962);
    ctx.closePath();
    ctx.fill();

    const rankText = data.cutoff?.rank ? formatNumber(data.cutoff.rank) : '--';
    const rankFontSize = rankText.length > 5 ? 224 : rankText.length > 4 ? 258 : 320;
    const rankScaleX = rankText.length > 5 ? 0.76 : rankText.length > 4 ? 0.8 : 0.86;
    const rankGradient = ctx.createLinearGradient(0, 640, 0, 930);
    rankGradient.addColorStop(0, '#ffe17a');
    rankGradient.addColorStop(0.5, palette.gold);
    rankGradient.addColorStop(1, '#ee9f09');
    ctx.fillStyle = rankGradient;
    ctx.font = `900 ${rankFontSize}px ${fontStack}`;
    ctx.textAlign = 'right';
    ctx.shadowColor = 'rgba(255,138,0,0.28)';
    ctx.shadowBlur = 18;
    ctx.save();
    ctx.translate(1000, 920);
    ctx.transform(1, 0, -0.035, 1, 0, 0);
    ctx.scale(rankScaleX, 1);
    ctx.fillText(rankText, 0, 0);
    ctx.restore();
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f2ad2b';
    ctx.font = `800 34px ${labelFontStack}`;
    drawTrackedTextCentered(
        ctx,
        playerRecordLang(
            data.cutoff?.rank
                ? 'leaderboard.shareCanvasCurrentRank'
                : 'leaderboard.shareCanvasNoRank'
        ),
        780,
        1000,
        7
    );

    ctx.strokeStyle = 'rgba(255,200,87,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CONTENT_LEFT, 1040);
    ctx.lineTo(CONTENT_RIGHT, 1040);
    ctx.stroke();

    ctx.fillStyle = palette.primary;
    ctx.font = `900 36px ${fontStack}`;
    ctx.fillText(playerRecordLang('leaderboard.publicTitle'), CONTENT_LEFT, PUBLIC_SECTION_Y + 52);
    ctx.fillStyle = palette.muted;
    ctx.font = `700 20px ${fontStack}`;
    ctx.fillText(`/ TOP ${data.rankLimit}`, CONTENT_LEFT + 174, PUBLIC_SECTION_Y + 50);

    const tableTop = PUBLIC_SECTION_Y + PUBLIC_HEADER_HEIGHT;
    if (placements.length === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.fillRect(CONTENT_LEFT, tableTop, CONTENT_RIGHT - CONTENT_LEFT, PUBLIC_ROW_HEIGHT);
        ctx.fillStyle = palette.muted;
        ctx.font = `700 24px ${fontStack}`;
        ctx.fillText(
            playerRecordLang('leaderboard.noPublicPlacementDynamic', {
                rank: data.rankLimit,
            }),
            CONTENT_LEFT + 28,
            tableTop + 60
        );
    } else {
        placements.forEach((placement, index) => {
            const y = tableTop + index * PUBLIC_ROW_HEIGHT;
            ctx.fillStyle = index % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.02)';
            ctx.fillRect(CONTENT_LEFT, y, CONTENT_RIGHT - CONTENT_LEFT, PUBLIC_ROW_HEIGHT - 4);
            ctx.fillStyle = palette.primary;
            ctx.fillRect(CONTENT_LEFT, y, 4, PUBLIC_ROW_HEIGHT - 4);

            const title = `${getScoreTopGameLabel(placement.game, placement.gameText)} · ${getScoreTopTypeLabel(placement.game, placement.scoreType, placement.typeText)}`;
            ctx.fillStyle = palette.white;
            ctx.font = `800 25px ${fontStack}`;
            drawFittedText(ctx, title, CONTENT_LEFT + 28, y + 56, 348);
            ctx.fillStyle = palette.muted;
            ctx.font = `700 22px ${fontStack}`;
            ctx.fillText(getScoreTopDeadlineLabel(placement.deadlineType), 756, y + 56);
            ctx.fillStyle = palette.gold;
            ctx.font = `900 30px ${fontStack}`;
            ctx.textAlign = 'right';
            ctx.fillText(
                `${playerRecordLang('leaderboard.rankPrefix')} ${formatNumber(placement.rank)} ${playerRecordLang('leaderboard.rankUnit')}`,
                CONTENT_RIGHT - 24,
                y + 58
            );
            ctx.textAlign = 'left';
        });
    }

    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(38, footerY - 20);
    ctx.lineTo(CONTENT_RIGHT, footerY - 20);
    ctx.stroke();

    if (logoResult.status === 'fulfilled') {
        const logo = logoResult.value;
        const cropX = Math.round(logo.width * 0.035);
        const cropY = Math.round(logo.height * 0.216);
        const cropWidth = Math.round(logo.width * 0.923);
        const cropHeight = Math.round(logo.height * 0.618);
        ctx.drawImage(logo, cropX, cropY, cropWidth, cropHeight, 14, footerY + 28, 252, 59);
    }
    ctx.fillStyle = palette.muted;
    ctx.font = `700 18px ${fontStack}`;
    ctx.fillText(playerRecordLang('leaderboard.shareCanvasFooter'), CONTENT_LEFT, footerY + 64);
    ctx.fillStyle = palette.primary;
    ctx.fillRect(CONTENT_LEFT, footerY + 88, 270, 4);
    ctx.fillStyle = palette.orange;
    ctx.fillRect(CONTENT_LEFT + 270, footerY + 88, 116, 4);

    ctx.strokeStyle = palette.primary;
    ctx.lineWidth = 3;
    drawCorner(ctx, 22, 22, 1, 1, 42);
    drawCorner(ctx, SHARE_WIDTH - 22, 22, -1, 1, 42);
    drawCorner(ctx, 22, height - 22, 1, -1, 42);
    drawCorner(ctx, SHARE_WIDTH - 22, height - 22, -1, -1, 42);

    return canvas.toDataURL('image/png');
};
