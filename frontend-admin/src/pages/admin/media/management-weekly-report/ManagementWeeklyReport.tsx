import React, { useEffect, useMemo, useState } from 'react';
import {
    App,
    Button,
    Card,
    Col,
    DatePicker,
    Input,
    Row,
    Select,
    Space,
    Spin,
    Typography,
} from 'antd';
import {
    CalendarOutlined,
    DownloadOutlined,
    FileImageOutlined,
    ReloadOutlined,
} from '@ant-design/icons';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { gLang } from '@common/language';
import { AdminPage } from '@common/components/PageLayout';
import usePageTitle from '@common/hooks/usePageTitle';
import presetBackgrounds from 'virtual:background-images';

import {
    managementWeeklyReportService,
    type ManagementWeeklyReportStats,
} from './management-weekly-report-service';

const REPORT_WIDTH = 1080;
const REPORT_MIN_HEIGHT = 1920;
const REPORT_BOTTOM_PADDING = 150;
const REPORT_LOGO_URL = '/logo/EaseCation2.png';
const REPORT_LOGO_WIDTH = 280;
const REPORT_LOGO_BOTTOM = 44;
const CUSTOM_BACKGROUND_VALUE = 'custom';

interface ReportMetric {
    label: string;
    value: number;
    accent: string;
}

const createFallbackStats = (
    startDate: string,
    endDate: string,
    rangeLabel: string
): ManagementWeeklyReportStats => ({
    startDate,
    endDate,
    rangeLabel,
    timezoneLabel: 'UTC+8 / China Time',
    inGameWarningCount: 0,
    inGameMuteCount: 0,
    inGameKickCount: 0,
    inGameHackCount: 0,
    inGameTotalCount: 0,
    antiCheatBanCount: 0,
    antiCheatHackCount: 0,
    antiCheatMuteCount: 0,
    antiCheatTotalCount: 0,
    ticketAcceptedCount: 0,
    ticketRejectedCount: 0,
    ticketAcceptedReportCount: 0,
    ticketAcceptedAppealCount: 0,
    ticketJudgementCaseCount: 0,
    ticketClosedJudgementCount: 0,
    ticketTotalCount: 0,
    scannedOperationCount: 0,
    fetchedAt: '',
});

const getReportMessage = () => gLang('managementWeeklyReport.canvas.playerMessage');

const getEcValues = () => [
    gLang('managementWeeklyReport.canvas.values.freedom'),
    gLang('managementWeeklyReport.canvas.values.equality'),
    gLang('managementWeeklyReport.canvas.values.fraternity'),
    gLang('managementWeeklyReport.canvas.values.innovation'),
];

const getInGameMetrics = (stats: ManagementWeeklyReportStats): ReportMetric[] => [
    {
        label: gLang('managementWeeklyReport.metrics.warning'),
        value: stats.inGameWarningCount,
        accent: '#ffcc66',
    },
    {
        label: gLang('managementWeeklyReport.metrics.mute'),
        value: stats.inGameMuteCount,
        accent: '#b88cff',
    },
    {
        label: gLang('managementWeeklyReport.metrics.kick'),
        value: stats.inGameKickCount,
        accent: '#66e3ff',
    },
    {
        label: gLang('managementWeeklyReport.metrics.hack'),
        value: stats.inGameHackCount,
        accent: '#ff7a66',
    },
];

const getAntiCheatMetrics = (stats: ManagementWeeklyReportStats): ReportMetric[] => [
    {
        label: gLang('managementWeeklyReport.metrics.ban'),
        value: stats.antiCheatBanCount,
        accent: '#ff5f57',
    },
    {
        label: gLang('managementWeeklyReport.metrics.hack'),
        value: stats.antiCheatHackCount,
        accent: '#ff9f43',
    },
    {
        label: gLang('managementWeeklyReport.metrics.mute'),
        value: stats.antiCheatMuteCount,
        accent: '#c084fc',
    },
];

const getTicketMetrics = (stats: ManagementWeeklyReportStats): ReportMetric[] => [
    {
        label: gLang('managementWeeklyReport.metrics.acceptedTicket'),
        value: stats.ticketAcceptedCount,
        accent: '#6ee7ff',
    },
    {
        label: gLang('managementWeeklyReport.metrics.rejectedTicket'),
        value: stats.ticketRejectedCount,
        accent: '#ff8a7a',
    },
    {
        label: gLang('managementWeeklyReport.metrics.acceptedReport'),
        value: stats.ticketAcceptedReportCount,
        accent: '#6ee7ff',
    },
    {
        label: gLang('managementWeeklyReport.metrics.acceptedAppeal'),
        value: stats.ticketAcceptedAppealCount,
        accent: '#9cff9a',
    },
    {
        label: gLang('managementWeeklyReport.metrics.newJudgementCase'),
        value: stats.ticketJudgementCaseCount,
        accent: '#ff9f43',
    },
    {
        label: gLang('managementWeeklyReport.metrics.closedJudgementCase'),
        value: stats.ticketClosedJudgementCount,
        accent: '#f472b6',
    },
];

const getChinaDate = (offsetDays = 0): string => {
    const time = Date.now() + 8 * 60 * 60 * 1000 + offsetDays * 24 * 60 * 60 * 1000;
    return new Date(time).toISOString().slice(0, 10);
};

const createDefaultDateRange = () => ({
    startDate: getChinaDate(-6),
    endDate: getChinaDate(),
});

const getPresetBackgroundLabel = (url: string, index: number) => {
    const fileName = decodeURIComponent(url.split('/').pop() ?? '');
    return fileName
        ? gLang('managementWeeklyReport.background.presetWithName', {
              index: index + 1,
              fileName,
          })
        : gLang('managementWeeklyReport.background.preset', { index: index + 1 });
};

const loadImage = (src: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(gLang('managementWeeklyReport.error.background')));
        image.src = src;
    });

const drawCoverImage = (
    context: CanvasRenderingContext2D,
    image: HTMLImageElement,
    width: number,
    height: number
) => {
    const scale = Math.max(width / image.width, height / image.height);
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;
    const x = (width - drawWidth) / 2;
    const y = (height - drawHeight) / 2;
    context.drawImage(image, x, y, drawWidth, drawHeight);
};

const drawReportLogo = async (context: CanvasRenderingContext2D, reportHeight: number) => {
    try {
        const logo = await loadImage(REPORT_LOGO_URL);
        const logoHeight = REPORT_LOGO_WIDTH * (logo.height / logo.width);
        const x = REPORT_WIDTH - 76 - REPORT_LOGO_WIDTH;
        const y = reportHeight - REPORT_LOGO_BOTTOM - logoHeight;

        context.save();
        context.globalAlpha = 0.9;
        context.shadowColor = 'rgba(0,0,0,0.35)';
        context.shadowBlur = 18;
        context.shadowOffsetY = 8;
        context.drawImage(logo, x, y, REPORT_LOGO_WIDTH, logoHeight);
        context.restore();
    } catch {
        // The report remains exportable if the optional brand mark cannot be loaded.
    }
};

const roundedRect = (
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
) => {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.lineTo(x + width - r, y);
    context.quadraticCurveTo(x + width, y, x + width, y + r);
    context.lineTo(x + width, y + height - r);
    context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    context.lineTo(x + r, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
};

const fillRoundedRect = (
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    fillStyle: string | CanvasGradient
) => {
    roundedRect(context, x, y, width, height, radius);
    context.fillStyle = fillStyle;
    context.fill();
};

const strokeRoundedRect = (
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    strokeStyle: string,
    lineWidth: number
) => {
    roundedRect(context, x, y, width, height, radius);
    context.strokeStyle = strokeStyle;
    context.lineWidth = lineWidth;
    context.stroke();
};

const drawBlurredBackdrop = (
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
) => {
    const padding = 28;
    const sourceX = Math.max(0, x - padding);
    const sourceY = Math.max(0, y - padding);
    const sourceWidth = Math.min(context.canvas.width - sourceX, width + padding * 2);
    const sourceHeight = Math.min(context.canvas.height - sourceY, height + padding * 2);
    const buffer = document.createElement('canvas');
    buffer.width = sourceWidth;
    buffer.height = sourceHeight;
    const bufferContext = buffer.getContext('2d');
    if (!bufferContext) return;

    bufferContext.drawImage(
        context.canvas,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        sourceWidth,
        sourceHeight
    );

    context.save();
    roundedRect(context, x, y, width, height, radius);
    context.clip();
    context.filter = 'blur(18px) saturate(1.18)';
    context.drawImage(buffer, sourceX, sourceY, sourceWidth, sourceHeight);
    context.filter = 'none';
    context.restore();
};

const drawTextWithLetterSpacing = (
    context: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    letterSpacing: number
) => {
    let currentX = x;
    for (const char of text) {
        context.fillText(char, currentX, y);
        currentX += context.measureText(char).width + letterSpacing;
    }
};

const drawGlassPanel = (
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius = 34
) => {
    drawBlurredBackdrop(context, x, y, width, height, radius);
    const gradient = context.createLinearGradient(x, y, x + width, y + height);
    gradient.addColorStop(0, 'rgba(255,255,255,0.25)');
    gradient.addColorStop(1, 'rgba(255,255,255,0.10)');
    fillRoundedRect(context, x, y, width, height, radius, gradient);
    strokeRoundedRect(context, x, y, width, height, radius, 'rgba(255,255,255,0.28)', 2);
};

const drawMetricCard = (
    context: CanvasRenderingContext2D,
    metric: ReportMetric,
    x: number,
    y: number,
    width: number,
    height: number
) => {
    drawGlassPanel(context, x, y, width, height, 28);

    context.fillStyle = metric.accent;
    context.beginPath();
    context.arc(x + 32, y + 32, 7, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = 'rgba(255,255,255,0.76)';
    context.font = '500 25px "Microsoft YaHei", "Noto Sans SC", sans-serif';
    context.fillText(metric.label, x + 50, y + 42);

    context.fillStyle = '#ffffff';
    context.font = '800 66px "Microsoft YaHei", "Noto Sans SC", sans-serif';
    context.fillText(String(metric.value), x + 30, y + 118);
};

const getSectionHeight = (metricCount: number, columns: number) => {
    const gap = 16;
    const cardHeight = 140;
    const rows = Math.ceil(metricCount / columns);
    return 84 + rows * cardHeight + (rows - 1) * gap + 28;
};

const getBalancedSectionColumns = (metricCount: number) => {
    if (metricCount <= 2) return Math.max(1, metricCount);
    if (metricCount % 3 === 0) return 3;
    if (metricCount % 2 === 0) return 2;
    return 3;
};

const drawSectionContent = (
    context: CanvasRenderingContext2D,
    title: string,
    total: number,
    metrics: ReportMetric[],
    x: number,
    y: number,
    width: number,
    columns: number
) => {
    const gap = 16;
    const cardHeight = 140;
    context.fillStyle = 'rgba(255,255,255,0.92)';
    context.font = '700 34px "Microsoft YaHei", "Noto Sans SC", sans-serif';
    context.fillText(title, x + 34, y + 54);

    context.fillStyle = 'rgba(255,255,255,0.62)';
    context.font = '500 24px "Microsoft YaHei", "Noto Sans SC", sans-serif';
    const totalLabel = gLang('managementWeeklyReport.canvas.total', { total });
    context.fillText(totalLabel, x + width - 34 - context.measureText(totalLabel).width, y + 54);

    const cardWidth = (width - 68 - gap * (columns - 1)) / columns;
    metrics.forEach((metric, index) => {
        const row = Math.floor(index / columns);
        const column = index % columns;
        drawMetricCard(
            context,
            metric,
            x + 34 + column * (cardWidth + gap),
            y + 82 + row * (cardHeight + gap),
            cardWidth,
            cardHeight
        );
    });
};

const drawSection = (
    context: CanvasRenderingContext2D,
    title: string,
    total: number,
    metrics: ReportMetric[],
    x: number,
    y: number,
    width: number,
    columns: number
) => {
    const height = getSectionHeight(metrics.length, columns);
    drawGlassPanel(context, x, y, width, height, 38);
    drawSectionContent(context, title, total, metrics, x, y, width, columns);
    return height;
};

const wrapTextLines = (context: CanvasRenderingContext2D, text: string, maxWidth: number) => {
    const lines: string[] = [];
    let line = '';
    for (const char of text) {
        const nextLine = line + char;
        if (line && context.measureText(nextLine).width > maxWidth) {
            lines.push(line);
            line = char;
        } else {
            line = nextLine;
        }
    }
    if (line) lines.push(line);
    return lines;
};

const drawWrappedText = (
    context: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    lineHeight: number
) => {
    const lines = wrapTextLines(context, text, maxWidth);
    lines.forEach((line, index) => {
        context.fillText(line, x, y + index * lineHeight);
    });
    return y + (lines.length - 1) * lineHeight;
};

const measureWrappedTextEndY = (
    context: CanvasRenderingContext2D,
    text: string,
    y: number,
    maxWidth: number,
    lineHeight: number
) => {
    const lines = wrapTextLines(context, text, maxWidth);
    return y + Math.max(0, lines.length - 1) * lineHeight;
};

const calculateReportHeight = (stats: ManagementWeeklyReportStats) => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return REPORT_MIN_HEIGHT;

    const left = 76;
    const contentWidth = REPORT_WIDTH - left * 2;
    const valueY = 326;
    const messageY = valueY + 134;

    context.font = '400 25px "Microsoft YaHei", "Noto Sans SC", sans-serif';
    const messageEndY = measureWrappedTextEndY(
        context,
        getReportMessage(),
        messageY + 52,
        contentWidth,
        42
    );

    const inGameMetrics = getInGameMetrics(stats);
    const antiCheatMetrics = getAntiCheatMetrics(stats);
    const ticketMetrics = getTicketMetrics(stats);

    let currentY = messageEndY + 72;
    currentY += getSectionHeight(
        inGameMetrics.length,
        getBalancedSectionColumns(inGameMetrics.length)
    );
    currentY += 34;
    currentY += getSectionHeight(
        antiCheatMetrics.length,
        getBalancedSectionColumns(antiCheatMetrics.length)
    );
    currentY += 34;
    currentY += getSectionHeight(
        ticketMetrics.length,
        getBalancedSectionColumns(ticketMetrics.length)
    );

    return Math.max(REPORT_MIN_HEIGHT, currentY + REPORT_BOTTOM_PADDING);
};

const renderReportPng = async (
    stats: ManagementWeeklyReportStats,
    backgroundUrl: string
): Promise<string> => {
    const reportHeight = calculateReportHeight(stats);
    const canvas = document.createElement('canvas');
    canvas.width = REPORT_WIDTH;
    canvas.height = reportHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error(gLang('managementWeeklyReport.error.canvas'));

    const fallbackGradient = context.createLinearGradient(0, 0, REPORT_WIDTH, reportHeight);
    fallbackGradient.addColorStop(0, '#18202d');
    fallbackGradient.addColorStop(0.55, '#243a4a');
    fallbackGradient.addColorStop(1, '#11151d');
    context.fillStyle = fallbackGradient;
    context.fillRect(0, 0, REPORT_WIDTH, reportHeight);

    if (backgroundUrl) {
        const image = await loadImage(backgroundUrl);
        drawCoverImage(context, image, REPORT_WIDTH, reportHeight);
    }

    context.fillStyle = 'rgba(6, 10, 18, 0.60)';
    context.fillRect(0, 0, REPORT_WIDTH, reportHeight);

    const vignette = context.createRadialGradient(
        650,
        480,
        120,
        560,
        reportHeight * 0.45,
        Math.max(1180, reportHeight * 0.62)
    );
    vignette.addColorStop(0, 'rgba(255,255,255,0.09)');
    vignette.addColorStop(0.58, 'rgba(0,0,0,0.20)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.72)');
    context.fillStyle = vignette;
    context.fillRect(0, 0, REPORT_WIDTH, reportHeight);

    const topGlow = context.createLinearGradient(0, 0, REPORT_WIDTH, reportHeight);
    topGlow.addColorStop(0, 'rgba(255,180,92,0.22)');
    topGlow.addColorStop(0.42, 'rgba(57,151,177,0.13)');
    topGlow.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = topGlow;
    context.fillRect(0, 0, REPORT_WIDTH, reportHeight);

    const left = 76;
    const contentWidth = REPORT_WIDTH - left * 2;

    context.fillStyle = 'rgba(255,255,255,0.68)';
    context.font = '500 24px "Microsoft YaHei", "Noto Sans SC", sans-serif';
    drawTextWithLetterSpacing(context, 'EASECATION WEEKLY', left, 120, 5);

    context.fillStyle = '#ffffff';
    context.font = '800 68px "Microsoft YaHei", "Noto Sans SC", sans-serif';
    context.fillText(gLang('managementWeeklyReport.canvas.title'), left, 222);

    context.fillStyle = 'rgba(255,255,255,0.76)';
    context.font = '400 29px "Microsoft YaHei", "Noto Sans SC", sans-serif';
    context.fillText(
        gLang('managementWeeklyReport.canvas.range', { range: stats.rangeLabel }),
        left,
        278
    );

    const values = getEcValues();
    const valueY = 326;
    const valueGap = 18;
    const valueWidth = (contentWidth - valueGap * (values.length - 1)) / values.length;
    values.forEach((value, index) => {
        const x = left + index * (valueWidth + valueGap);
        drawGlassPanel(context, x, valueY, valueWidth, 76, 24);
        context.fillStyle = 'rgba(255,255,255,0.90)';
        context.font = '700 31px "Microsoft YaHei", "Noto Sans SC", sans-serif';
        const textWidth = context.measureText(value).width;
        context.fillText(value, x + (valueWidth - textWidth) / 2, valueY + 50);
    });

    const messageY = valueY + 134;
    context.fillStyle = 'rgba(255,255,255,0.86)';
    context.font = '700 31px "Microsoft YaHei", "Noto Sans SC", sans-serif';
    context.fillText(gLang('managementWeeklyReport.canvas.messageTitle'), left, messageY);

    context.fillStyle = 'rgba(255,255,255,0.66)';
    context.font = '400 25px "Microsoft YaHei", "Noto Sans SC", sans-serif';
    const messageEndY = drawWrappedText(
        context,
        getReportMessage(),
        left,
        messageY + 52,
        contentWidth,
        42
    );

    const inGameMetrics = getInGameMetrics(stats);
    const antiCheatMetrics = getAntiCheatMetrics(stats);
    const ticketMetrics = getTicketMetrics(stats);

    let currentY = messageEndY + 72;
    currentY += drawSection(
        context,
        gLang('managementWeeklyReport.sections.inGame'),
        stats.inGameTotalCount,
        inGameMetrics,
        left,
        currentY,
        contentWidth,
        getBalancedSectionColumns(inGameMetrics.length)
    );

    currentY += 34;
    currentY += drawSection(
        context,
        gLang('managementWeeklyReport.sections.antiCheat'),
        stats.antiCheatTotalCount,
        antiCheatMetrics,
        left,
        currentY,
        contentWidth,
        getBalancedSectionColumns(antiCheatMetrics.length)
    );

    currentY += 34;
    drawSection(
        context,
        gLang('managementWeeklyReport.sections.ticket'),
        stats.ticketTotalCount,
        ticketMetrics,
        left,
        currentY,
        contentWidth,
        getBalancedSectionColumns(ticketMetrics.length)
    );

    await drawReportLogo(context, reportHeight);

    return canvas.toDataURL('image/png');
};

const ReportPreview = ({
    stats,
    backgroundUrl,
    loading,
}: {
    stats: ManagementWeeklyReportStats;
    backgroundUrl: string;
    loading: boolean;
}) => {
    const [previewUrl, setPreviewUrl] = useState('');

    useEffect(() => {
        let cancelled = false;
        setPreviewUrl('');

        void renderReportPng(stats, backgroundUrl)
            .then(url => {
                if (!cancelled) setPreviewUrl(url);
            })
            .catch(() => {
                if (!cancelled) setPreviewUrl('');
            });

        return () => {
            cancelled = true;
        };
    }, [backgroundUrl, stats]);

    return (
        <div
            style={{
                position: 'relative',
                margin: '0 auto',
                width: '100%',
                maxWidth: 544,
                overflow: 'hidden',
                borderRadius: 24,
                border: '1px solid rgba(255,255,255,0.15)',
                background: '#17202b',
                boxShadow: '0 22px 58px rgba(0,0,0,0.28)',
            }}
        >
            {previewUrl ? (
                <img
                    src={previewUrl}
                    alt={gLang('managementWeeklyReport.previewAlt')}
                    style={{ display: 'block', width: '100%', height: 'auto' }}
                />
            ) : (
                <div
                    style={{
                        minHeight: 608,
                        aspectRatio: '9 / 16',
                        background: 'linear-gradient(135deg,#18202d,#243a4a 55%,#11151d)',
                    }}
                />
            )}
            {loading || !previewUrl ? (
                <div
                    style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'grid',
                        placeItems: 'center',
                        background: 'rgba(0,0,0,0.35)',
                        color: 'rgba(255,255,255,0.85)',
                        backdropFilter: 'blur(8px)',
                    }}
                >
                    <Spin />
                </div>
            ) : null}
        </div>
    );
};

const ManagementWeeklyReport = () => {
    usePageTitle();
    const { message: messageApi } = App.useApp();
    const defaults = useMemo(createDefaultDateRange, []);
    const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
        dayjs(defaults.startDate),
        dayjs(defaults.endDate),
    ]);
    const [selectedBackground, setSelectedBackground] = useState(presetBackgrounds[0] ?? '');
    const [customBackgroundUrl, setCustomBackgroundUrl] = useState('');
    const [stats, setStats] = useState<ManagementWeeklyReportStats | null>(null);
    const [loading, setLoading] = useState(false);
    const [exporting, setExporting] = useState(false);

    useEffect(() => {
        if (!customBackgroundUrl) return;
        return () => URL.revokeObjectURL(customBackgroundUrl);
    }, [customBackgroundUrl]);

    const startDate = dateRange[0]?.format('YYYY-MM-DD') ?? defaults.startDate;
    const endDate = dateRange[1]?.format('YYYY-MM-DD') ?? defaults.endDate;
    const backgroundUrl =
        selectedBackground === CUSTOM_BACKGROUND_VALUE ? customBackgroundUrl : selectedBackground;
    const displayStats =
        stats ??
        createFallbackStats(
            startDate,
            endDate,
            gLang('managementWeeklyReport.fallbackRange', { startDate, endDate })
        );

    const handleGenerate = async () => {
        setLoading(true);
        try {
            const data = await managementWeeklyReportService.getStats({ startDate, endDate });
            setStats(data);
            messageApi.success(gLang('managementWeeklyReport.message.generateSuccess'));
        } finally {
            setLoading(false);
        }
    };

    const handleCustomBackgroundChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            messageApi.error(gLang('managementWeeklyReport.message.invalidBackground'));
            return;
        }
        setCustomBackgroundUrl(URL.createObjectURL(file));
        setSelectedBackground(CUSTOM_BACKGROUND_VALUE);
    };

    const handleExport = async () => {
        if (!stats) {
            messageApi.error(gLang('managementWeeklyReport.message.generateFirst'));
            return;
        }

        setExporting(true);
        try {
            const pngUrl = await renderReportPng(stats, backgroundUrl);
            const link = document.createElement('a');
            link.href = pngUrl;
            link.download = `EaseCation-Management-Weekly-${stats.startDate}-${stats.endDate}.png`;
            link.click();
            messageApi.success(gLang('managementWeeklyReport.message.exportSuccess'));
        } catch (error) {
            messageApi.error(
                error instanceof Error
                    ? error.message
                    : gLang('managementWeeklyReport.message.exportFailed')
            );
        } finally {
            setExporting(false);
        }
    };

    return (
        <AdminPage
            variant="wide"
            title={gLang('managementWeeklyReport.pageTitle')}
            description={gLang('managementWeeklyReport.description')}
        >
            <Row gutter={[16, 16]}>
                <Col xs={24} xl={8}>
                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                        <Card title={gLang('managementWeeklyReport.range.title')}>
                            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                                <DatePicker.RangePicker
                                    value={dateRange}
                                    onChange={value => {
                                        if (value?.[0] && value?.[1]) {
                                            setDateRange([value[0], value[1]]);
                                        }
                                    }}
                                    allowClear={false}
                                    style={{ width: '100%' }}
                                />
                                <Typography.Text type="secondary">
                                    <CalendarOutlined /> {gLang('managementWeeklyReport.range.tip')}
                                </Typography.Text>
                                <Button
                                    type="primary"
                                    block
                                    icon={<ReloadOutlined />}
                                    onClick={handleGenerate}
                                    loading={loading}
                                >
                                    {gLang('managementWeeklyReport.actions.generate')}
                                </Button>
                            </Space>
                        </Card>

                        <Card title={gLang('managementWeeklyReport.background.title')}>
                            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                                <Select
                                    value={selectedBackground}
                                    onChange={setSelectedBackground}
                                    style={{ width: '100%' }}
                                    options={[
                                        ...presetBackgrounds.map((url, index) => ({
                                            label: getPresetBackgroundLabel(url, index),
                                            value: url,
                                        })),
                                        ...(customBackgroundUrl
                                            ? [
                                                  {
                                                      label: gLang(
                                                          'managementWeeklyReport.background.custom'
                                                      ),
                                                      value: CUSTOM_BACKGROUND_VALUE,
                                                  },
                                              ]
                                            : []),
                                    ]}
                                />
                                <Input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleCustomBackgroundChange}
                                />
                                <Typography.Text type="warning">
                                    <FileImageOutlined />{' '}
                                    {gLang('managementWeeklyReport.background.tip')}
                                </Typography.Text>
                            </Space>
                        </Card>
                    </Space>
                </Col>

                <Col xs={24} xl={16}>
                    <Card
                        title={gLang('managementWeeklyReport.preview.title')}
                        extra={
                            <Button
                                icon={<DownloadOutlined />}
                                onClick={handleExport}
                                disabled={!stats || loading}
                                loading={exporting}
                            >
                                {gLang('managementWeeklyReport.actions.export')}
                            </Button>
                        }
                    >
                        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                            <ReportPreview
                                stats={displayStats}
                                backgroundUrl={backgroundUrl}
                                loading={loading}
                            />
                            <Typography.Text type="secondary">
                                {gLang('managementWeeklyReport.preview.tip')}
                            </Typography.Text>
                            {stats?.fetchedAt ? (
                                <Typography.Text type="secondary">
                                    {gLang('managementWeeklyReport.preview.updatedAt', {
                                        time: new Date(stats.fetchedAt).toLocaleString(),
                                    })}
                                </Typography.Text>
                            ) : null}
                        </Space>
                    </Card>
                </Col>
            </Row>
        </AdminPage>
    );
};

export default ManagementWeeklyReport;
