import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App, Button, Card, Col, Progress, Row, Space, Tag } from 'antd';
import {
    CheckCircleOutlined,
    ClockCircleOutlined,
    CloseCircleOutlined,
    FileSearchOutlined,
    AppstoreOutlined,
    LoadingOutlined,
    LockOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router';
import { useTheme } from '@common/contexts/ThemeContext';
import { gLang } from '@common/language';
import type { ReplayRecordDataDto, ReplayVisualizationDataJobDataDto } from '@easecation/ecapi-sdk';
import type { TacticalAnalysisAccess } from '@ecuc/shared/types/tactical-analysis.types';
import usePageTitle from '@common/hooks/usePageTitle';
import {
    createReplayVisualizationDataJob,
    getTacticalAnalysisAccess,
    getReplayPlayerHeadIconObjectUrl,
    getReplayRecord,
    getReplayVisualizationData,
    getReplayVisualizationDataJob,
    isReplayWithinRecentUtcPlus8NaturalDays,
} from '../../services/replay.service';
import { ReplayCanvas } from './ReplayCanvas';
import { MapLegend } from './ReplayLegends';
import styles from './ReplayViewer.module.css';
import type { PlayerElimination, ReplayVisualizationDataset } from './replayViewer.types';
import type { EventFilter, LayerVisibility, TacticalPresetKey } from './replayViewer.types';
import { DEFAULT_LAYER_VISIBILITY, TACTICAL_PRESETS } from './replayViewer.types';
import type { WinPredictionState } from './winPrediction.types';
import { computeWinPrediction } from './winPrediction.utils';
import { WinPredictionBar } from './WinPredictionBar';
import { buildPlayerRatingFrames } from './playerRating.utils';
import type { BroadcastDensity, TacticalBroadcast } from './tacticalBroadcast.types';
import { generateTacticalBroadcasts } from './tacticalBroadcast.utils';
import { TacticalBroadcastOverlay } from './TacticalBroadcastOverlay';
import { ReplayPlaybackControls } from './ReplayPlaybackControls';
import { ReplaySidePanel } from './ReplaySidePanel';
import {
    DEFAULT_VIEW_ZOOM,
    formatReplayStartDate,
    getPlayerEliminations,
    getReplayGameName,
    getReplayMapName,
    getReplayRecordGameName,
    getReplayRecordMapName,
    normalizeEcid,
    parsePositiveInteger,
    type ReplayViewOffset,
} from './replayViewer.utils';

const DEFAULT_TRAIL_SECONDS = 26;
const EXPORT_FPS = 30;
const VIDEO_MIME_TYPES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

type CanvasWithCaptureStream = HTMLCanvasElement & {
    captureStream: (frameRate?: number) => MediaStream;
};

const waitAnimationFrame = () =>
    new Promise<number>(resolve => window.requestAnimationFrame(resolve));

const getSupportedVideoMimeType = () => {
    if (typeof MediaRecorder === 'undefined') return '';
    return VIDEO_MIME_TYPES.find(type => MediaRecorder.isTypeSupported(type)) ?? '';
};

const getFallbackReplayJob = (
    recordId: number,
    errorMessage: string
): ReplayVisualizationDataJobDataDto => {
    const now = new Date().toISOString();
    return {
        createdAt: now,
        errorMessage,
        finishedAt: now,
        jobId: '',
        progressMessage: null,
        recordId,
        startedAt: null,
        status: 'failed',
    };
};

const isReplayArchiveMissing = (record: ReplayRecordDataDto): boolean =>
    record.archiveAvailable === false && !record.uploadTime;

const canAccessReplayTime = (
    access: TacticalAnalysisAccess,
    record: ReplayRecordDataDto
): boolean => {
    if (access.replayDays === null) return true;
    const rawTime = record.createTime ?? record.uploadTime;
    return isReplayWithinRecentUtcPlus8NaturalDays(rawTime, access.replayDays);
};

const ReplayViewer: React.FC = () => {
    usePageTitle(gLang('pageTitle./account/:ecid/replay/:replayId'));
    const { isDark } = useTheme();
    const navigate = useNavigate();
    const params = useParams();
    const routeRawEcid = useMemo(() => params.ecid?.trim() ?? '', [params.ecid]);
    const routeEcid = useMemo(() => normalizeEcid(params.ecid), [params.ecid]);
    const routeReplayId = useMemo(() => parsePositiveInteger(params.replayId), [params.replayId]);
    const { message: messageApi } = App.useApp();
    const autoStartedRef = useRef(false);
    const [loading, setLoading] = useState(false);
    const [job, setJob] = useState<ReplayVisualizationDataJobDataDto | null>(null);
    const [loadingVisualizationData, setLoadingVisualizationData] = useState(false);
    const [waitingSeconds, setWaitingSeconds] = useState(0);
    const [accessDenied, setAccessDenied] = useState<'none' | 'range' | null>(null);
    const [tacticalAccess, setTacticalAccess] = useState<TacticalAnalysisAccess | null>(null);
    const [data, setData] = useState<ReplayVisualizationDataset | null>(null);
    const [recordInfo, setRecordInfo] = useState<ReplayRecordDataDto | null>(null);
    const [currentTick, setCurrentTick] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [speed, setSpeed] = useState(1);
    const [viewZoom, setViewZoom] = useState(DEFAULT_VIEW_ZOOM);
    const [viewOffset, setViewOffset] = useState<ReplayViewOffset>({ x: 0, z: 0 });
    const [trailSeconds, setTrailSeconds] = useState(DEFAULT_TRAIL_SECONDS);
    const [highlightFocusedPlayer, setHighlightFocusedPlayer] = useState(true);
    const [exportingVideo, setExportingVideo] = useState(false);
    const [exportProgress, setExportProgress] = useState(0);
    const [focusedPlayerId, setFocusedPlayerId] = useState<string | null>(null);
    const [selectedPlayers, setSelectedPlayers] = useState<string[]>([]);
    const [headIconUrls, setHeadIconUrls] = useState<Record<string, string | null>>({});
    const [layerVisibility, setLayerVisibility] = useState<LayerVisibility>({
        ...DEFAULT_LAYER_VISIBILITY,
    });
    const [eventFilter, setEventFilter] = useState<EventFilter>('all');
    const [broadcastEnabled, setBroadcastEnabled] = useState(true);
    const [mapLegendOpen, setMapLegendOpen] = useState(false);
    const projectorRef = useRef<((x: number, z: number) => { x: number; y: number }) | null>(null);
    const handleProjectorReady = useCallback(
        (fn: (x: number, z: number) => { x: number; y: number }) => {
            projectorRef.current = fn;
        },
        []
    );
    const [broadcastDensity, setBroadcastDensity] = useState<BroadcastDensity>('standard');
    const [activeImpactId, setActiveImpactId] = useState<string | null>(null);
    const replayCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const handleCanvasReady = useCallback((canvas: HTMLCanvasElement | null) => {
        replayCanvasRef.current = canvas;
    }, []);

    const handlePresetChange = useCallback((presetKey: TacticalPresetKey) => {
        const preset = TACTICAL_PRESETS[presetKey];
        setLayerVisibility({ ...preset.layers });
        setHighlightFocusedPlayer(preset.highlightFocused);
    }, []);

    const handlePrevEvent = useCallback(() => {
        if (!data) return;
        const sorted = [...data.events].sort((a, b) => a.tick - b.tick);
        const prev = sorted.filter(e => e.tick < currentTick - 1).pop();
        if (prev) setCurrentTick(prev.tick);
    }, [currentTick, data]);

    const handleNextEvent = useCallback(() => {
        if (!data) return;
        const sorted = [...data.events].sort((a, b) => a.tick - b.tick);
        const next = sorted.find(e => e.tick > currentTick + 1);
        if (next) setCurrentTick(next.tick);
    }, [currentTick, data]);

    const handleResetView = useCallback(() => {
        setViewZoom(DEFAULT_VIEW_ZOOM);
        setViewOffset({ x: 0, z: 0 });
    }, []);

    const eliminations = useMemo(
        () => (data ? getPlayerEliminations(data) : new Map<string, PlayerElimination>()),
        [data]
    );
    const winPrediction = useMemo<WinPredictionState | null>(
        () => (data ? computeWinPrediction(data) : null),
        [data]
    );
    const ratingFrames = useMemo(
        () => (data ? buildPlayerRatingFrames(data, eliminations) : []),
        [data, eliminations]
    );

    const tacticalBroadcasts = useMemo<TacticalBroadcast[]>(() => {
        const r = data && winPrediction ? generateTacticalBroadcasts(data, winPrediction) : [];
        return r;
    }, [data, winPrediction]);

    const focusedPlayerTeam = useMemo(() => {
        if (!data || !focusedPlayerId) return null;
        const player = data.players.find(p => p.id === focusedPlayerId);
        return player?.team ?? null;
    }, [data, focusedPlayerId]);
    const visibleSelectedPlayerCount = useMemo(() => {
        if (!data) return 0;
        return data.players.filter(player => {
            if (!selectedPlayers.includes(player.id)) return false;
            const elimination = eliminations.get(player.id);
            return !elimination || currentTick < elimination.tick;
        }).length;
    }, [currentTick, data, eliminations, selectedPlayers]);

    const parsingSteps = useMemo(
        () => [
            {
                description: gLang('replayViewer.parseStepAccountDesc'),
                label: gLang('replayViewer.parseStepAccount'),
            },
            {
                description: gLang('replayViewer.parseStepArchiveDesc'),
                label: gLang('replayViewer.parseStepArchive'),
            },
            {
                description: gLang('replayViewer.parseStepTracksDesc'),
                label: gLang('replayViewer.parseStepTracks'),
            },
            {
                description: gLang('replayViewer.parseStepTacticsDesc'),
                label: gLang('replayViewer.parseStepTactics'),
            },
            {
                description: gLang('replayViewer.parseStepViewerDesc'),
                label: gLang('replayViewer.parseStepViewer'),
            },
        ],
        []
    );
    const activeParsingStep = useMemo(() => {
        if (loadingVisualizationData) return 4;
        if (!job) return loading ? 0 : 0;
        if (job.status === 'queued') return 1;
        if (job.status === 'failed') return Math.max(0, parsingSteps.length - 1);
        if (job.status === 'succeeded') return 4;
        const progressText = job.progressMessage || '';
        if (/track|player|block/i.test(progressText)) return 2;
        if (/landmark|outline/i.test(progressText)) return 3;
        return 2;
    }, [job, loading, loadingVisualizationData, parsingSteps.length]);
    const parsingProgress = useMemo(
        () =>
            Math.round(
                ((activeParsingStep +
                    (job?.status === 'succeeded' || loadingVisualizationData ? 1 : 0.35)) /
                    parsingSteps.length) *
                    100
            ),
        [activeParsingStep, job?.status, loadingVisualizationData, parsingSteps.length]
    );
    const parsingTitle = useMemo(() => {
        if (job?.status === 'failed') return gLang('replayViewer.parseFailed');
        if (loadingVisualizationData || job?.status === 'succeeded')
            return gLang('replayViewer.loadingVisualizationData');
        if (job?.status === 'queued') return gLang('replayViewer.parseQueued');
        if (job?.status === 'running') return gLang('replayViewer.generatingTacticalView');
        return gLang('replayViewer.prepareAnalysis');
    }, [job?.status, loadingVisualizationData]);
    const parsingDescription = useMemo(() => {
        if (job?.status === 'failed')
            return job.errorMessage || gLang('replayViewer.parseFailedHint');
        if (loadingVisualizationData || job?.status === 'succeeded')
            return gLang('replayViewer.loadingVisualizationDataHint');
        if (job?.progressMessage) return job.progressMessage;
        if (job?.status === 'queued') return gLang('replayViewer.parseQueuedHint');
        if (waitingSeconds >= 25) return gLang('replayViewer.parseLongWaitingHint');
        if (waitingSeconds >= 8) return gLang('replayViewer.parseStillWorkingHint');
        return gLang('replayViewer.parseWaitingHint');
    }, [
        job?.errorMessage,
        job?.progressMessage,
        job?.status,
        loadingVisualizationData,
        waitingSeconds,
    ]);
    const pendingReplayKicker = recordInfo
        ? `${gLang('replayViewer.preparingViewing')}${getReplayRecordGameName(recordInfo)}`
        : gLang('replayViewer.prepareKicker');
    const pendingReplayTitle = recordInfo
        ? `${getReplayRecordMapName(recordInfo)} —${formatReplayStartDate(recordInfo.createTime ?? recordInfo.uploadTime)}`
        : routeReplayId
          ? gLang('replayViewer.recordTitle', { recordId: String(routeReplayId) })
          : gLang('replayViewer.waitingRecord');

    useEffect(() => {
        autoStartedRef.current = false;
        setWaitingSeconds(0);
        setAccessDenied(null);
        setTacticalAccess(null);
    }, [routeReplayId]);

    const applyReplayDataset = useCallback(
        (dataset: ReplayVisualizationDataset) => {
            const nextFocusedPlayerId =
                dataset.players.find(player => normalizeEcid(player.id) === routeEcid)?.id ??
                dataset.players.find(player => normalizeEcid(player.nickname) === routeEcid)?.id ??
                null;

            // Filter out pure spectators and mark spectator players
            const filteredPlayers = dataset.players.filter(p => (p as any).role !== 'spectator');
            const spectatorIds = new Set(
                dataset.players.filter(p => (p as any).role === 'spectator').map(p => p.id)
            );
            const filteredTracks = dataset.tracks.filter(t => !spectatorIds.has(t.playerId));
            dataset = { ...dataset, players: filteredPlayers, tracks: filteredTracks };

            setData(dataset);

            setFocusedPlayerId(nextFocusedPlayerId);
            setSelectedPlayers(dataset.players.map(player => player.id));
            setViewZoom(DEFAULT_VIEW_ZOOM);
            setViewOffset({ x: 0, z: 0 });
            setTrailSeconds(DEFAULT_TRAIL_SECONDS);
            setHighlightFocusedPlayer(true);
            setCurrentTick(0);
            setPlaying(true);
        },
        [routeEcid]
    );

    const loadReplayDataset = useCallback(
        async (jobId: string) => {
            setLoadingVisualizationData(true);
            try {
                applyReplayDataset(await getReplayVisualizationData(jobId, routeRawEcid));
            } finally {
                setLoadingVisualizationData(false);
            }
        },
        [applyReplayDataset, routeRawEcid]
    );

    const verifyTacticalAnalysisAccess = useCallback(async () => {
        if (!routeRawEcid) return null;
        const access = await getTacticalAnalysisAccess(routeRawEcid);
        setTacticalAccess(access);
        return access;
    }, [routeRawEcid]);

    const startReplayJob = useCallback(async () => {
        if (!routeReplayId) {
            messageApi.warning(gLang('tacticalAnalysis.replayGate.exportLockedToast'));
            return;
        }
        setLoading(true);
        setData(null);
        setRecordInfo(null);
        setJob(null);
        setLoadingVisualizationData(false);
        setWaitingSeconds(0);
        setAccessDenied(null);
        setCurrentTick(0);
        setPlaying(false);
        setFocusedPlayerId(null);
        try {
            const access = await verifyTacticalAnalysisAccess();
            if (!access?.canUse) {
                setAccessDenied('none');
                return;
            }
            const record = await getReplayRecord(routeReplayId, routeRawEcid);
            setRecordInfo(record);
            const replayBelongsToRouteEcid = record.players.some(
                player => normalizeEcid(player.ecid) === routeEcid
            );
            if (routeEcid && !replayBelongsToRouteEcid) {
                setJob(
                    getFallbackReplayJob(routeReplayId, gLang('replayViewer.recordNotInAccount'))
                );
                messageApi.error(gLang('replayViewer.recordNotInAccount'));
                return;
            }
            if (!canAccessReplayTime(access, record)) {
                setAccessDenied('range');
                return;
            }
            if (isReplayArchiveMissing(record)) {
                const archiveMissingMessage = gLang('replayViewer.archiveMissing');
                setJob(getFallbackReplayJob(routeReplayId, archiveMissingMessage));
                messageApi.error(archiveMissingMessage);
                return;
            }
            const createdJob = await createReplayVisualizationDataJob(
                routeReplayId,
                {
                    includeBlocks: true,
                    includeLandmarks: true,
                    sampleRate: 10,
                },
                routeRawEcid
            );
            setJob(createdJob);
            if (createdJob.status === 'succeeded') {
                await loadReplayDataset(createdJob.jobId);
            }
        } catch (error) {
            const errorMessage =
                error instanceof Error ? error.message : gLang('replayViewer.loadFailed');
            setJob(getFallbackReplayJob(routeReplayId, errorMessage));
            messageApi.error(errorMessage);
        } finally {
            setLoading(false);
        }
    }, [
        loadReplayDataset,
        messageApi,
        routeEcid,
        routeRawEcid,
        routeReplayId,
        verifyTacticalAnalysisAccess,
    ]);

    useEffect(() => {
        if (!job?.jobId || job.status === 'succeeded' || job.status === 'failed') return;
        const timer = window.setInterval(async () => {
            try {
                const nextJob = await getReplayVisualizationDataJob(job.jobId, routeRawEcid);
                setJob(nextJob);
                if (nextJob.status === 'succeeded') {
                    window.clearInterval(timer);
                    await loadReplayDataset(nextJob.jobId);
                }
            } catch (error) {
                window.clearInterval(timer);
                messageApi.error(
                    error instanceof Error ? error.message : gLang('replayViewer.loadFailed')
                );
            }
        }, 1600);
        return () => window.clearInterval(timer);
    }, [job?.jobId, job?.status, loadReplayDataset, messageApi, routeRawEcid]);

    useEffect(() => {
        if (data || job?.status === 'failed') return undefined;
        if (!loading && !job && !loadingVisualizationData) return undefined;
        const timer = window.setInterval(() => {
            setWaitingSeconds(value => value + 1);
        }, 1000);
        return () => window.clearInterval(timer);
    }, [data, job, loading, loadingVisualizationData]);

    useEffect(() => {
        if (!routeReplayId || autoStartedRef.current) return;
        autoStartedRef.current = true;
        void startReplayJob();
    }, [routeReplayId, startReplayJob]);

    useEffect(() => {
        if (!playing || !data) return;
        let raf = 0;
        let last = performance.now();
        const tick = (now: number) => {
            const deltaSeconds = (now - last) / 1000;
            last = now;
            setCurrentTick(value => {
                const next = Math.min(
                    data.durationTicks,
                    value + deltaSeconds * data.tickRate * speed
                );
                if (next >= data.durationTicks) {
                    setPlaying(false);
                }
                return next;
            });
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [data, playing, speed]);

    useEffect(() => {
        if (!data) {
            setHeadIconUrls({});
            return undefined;
        }
        let cancelled = false;
        const urls: string[] = [];
        Promise.all(
            data.players.map(async player => {
                const url = await getReplayPlayerHeadIconObjectUrl(
                    Number(data.recordId),
                    player.id,
                    routeRawEcid
                );
                if (url) urls.push(url);
                return [player.id, url] as const;
            })
        ).then(entries => {
            if (!cancelled) {
                setHeadIconUrls(Object.fromEntries(entries));
            }
        });
        return () => {
            cancelled = true;
            urls.forEach(url => URL.revokeObjectURL(url));
        };
    }, [data, routeRawEcid]);

    const exportReplayVideo = useCallback(async () => {
        if (!data || exportingVideo) return;
        if (!tacticalAccess?.features.videoExport) {
            messageApi.warning(gLang('tacticalAnalysis.replayGate.exportLockedToast'));
            return;
        }
        const canvas = replayCanvasRef.current as CanvasWithCaptureStream | null;
        if (!canvas?.captureStream || typeof MediaRecorder === 'undefined') {
            messageApi.warning(gLang('replayViewer.exportUnsupported'));
            return;
        }

        const stream = canvas.captureStream(EXPORT_FPS);
        const mimeType = getSupportedVideoMimeType();
        const chunks: Blob[] = [];
        const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
        const finished = new Promise<Blob>((resolve, reject) => {
            recorder.ondataavailable = event => {
                if (event.data.size > 0) chunks.push(event.data);
            };
            recorder.onerror = () => reject(new Error(gLang('replayViewer.exportFailed')));
            recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
        });

        setExportingVideo(true);
        setExportProgress(0);
        setPlaying(false);
        setCurrentTick(0);
        await waitAnimationFrame();
        await waitAnimationFrame();

        const exportSpeed = Math.max(speed, 0.5);
        const startedAt = performance.now();
        recorder.start(1000);
        messageApi.info(gLang('replayViewer.exportStarted'));

        try {
            let nextTick = 0;
            let lastProgress = -1;
            while (nextTick < data.durationTicks) {
                const now = await waitAnimationFrame();
                const elapsedSeconds = (now - startedAt) / 1000;
                nextTick = Math.min(
                    data.durationTicks,
                    elapsedSeconds * data.tickRate * exportSpeed
                );
                setCurrentTick(nextTick);
                const nextProgress = Math.round((nextTick / data.durationTicks) * 100);
                if (nextProgress !== lastProgress) {
                    setExportProgress(nextProgress);
                    lastProgress = nextProgress;
                }
            }
            recorder.stop();
            const blob = await finished;
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `replay-${data.recordId || routeReplayId || 'video'}.webm`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
            messageApi.success(gLang('replayViewer.exportFinished'));
        } catch {
            if (recorder.state !== 'inactive') recorder.stop();
            messageApi.error(gLang('replayViewer.exportFailed'));
        } finally {
            stream.getTracks().forEach(track => track.stop());
            setExportingVideo(false);
            setExportProgress(0);
        }
    }, [
        data,
        exportingVideo,
        messageApi,
        routeReplayId,
        speed,
        tacticalAccess?.features.videoExport,
    ]);

    const renderParsingStepIcon = (index: number) => {
        if (job?.status === 'failed' && index === activeParsingStep) return <CloseCircleOutlined />;
        if (index < activeParsingStep || loadingVisualizationData || job?.status === 'succeeded')
            return <CheckCircleOutlined />;
        if (
            index === activeParsingStep &&
            (loading || job?.status === 'queued' || job?.status === 'running')
        ) {
            return <LoadingOutlined />;
        }
        return <ClockCircleOutlined />;
    };

    const accessGateTitle =
        accessDenied === 'range'
            ? gLang('tacticalAnalysis.replayGate.rangeTitle')
            : gLang('tacticalAnalysis.replayGate.noAccessTitle');
    const accessGateDesc =
        accessDenied === 'range'
            ? gLang('tacticalAnalysis.replayGate.rangeDesc', {
                  accessName:
                      tacticalAccess?.accessName ||
                      gLang('tacticalAnalysis.replayGate.fallbackAccessName'),
                  days: tacticalAccess?.replayDays || 0,
              })
            : gLang('tacticalAnalysis.replayGate.noAccessDesc');
    const accessGateHint =
        accessDenied === 'range'
            ? tacticalAccess?.upgradeHint || gLang('tacticalAnalysis.replayGate.rangeHint')
            : tacticalAccess?.upgradeHint || gLang('tacticalAnalysis.replayGate.noAccessHint');
    return (
        <div className={styles.pageShell}>
            {accessDenied ? (
                <Row gutter={[18, 18]}>
                    <Col lg={17} xs={24}>
                        <Card
                            className={`${styles.viewerCard} ${styles.accessGateCard}`}
                            styles={{ body: { padding: 0 } }}
                        >
                            <div className={styles.canvasHeader}>
                                <div className={styles.replayMeta}>
                                    <span className={styles.replayKicker}>
                                        {gLang('replayViewer.prepareKicker')}
                                    </span>
                                    <strong>
                                        {routeReplayId
                                            ? gLang('replayViewer.recordTitle', {
                                                  recordId: String(routeReplayId),
                                              })
                                            : gLang('replayViewer.waitingRecord')}
                                    </strong>
                                    <span>{accessGateTitle}</span>
                                </div>
                            </div>
                            <div className={styles.accessGateStage}>
                                <div className={styles.accessGatePanel}>
                                    <div className={styles.accessGateIcon}>
                                        <LockOutlined />
                                    </div>
                                    <strong>{accessGateTitle}</strong>
                                    <span>{accessGateDesc}</span>
                                    <Button
                                        onClick={() =>
                                            navigate(`/account/${encodeURIComponent(routeRawEcid)}`)
                                        }
                                        type="primary"
                                    >
                                        {accessDenied === 'range'
                                            ? gLang('tacticalAnalysis.replayGate.backRecent')
                                            : gLang('replayViewer.backToAccount')}
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    </Col>
                    <Col lg={7} xs={24}>
                        <Card
                            className={`${styles.sideCard} ${styles.parseSideCard}`}
                            title={
                                <span className={styles.sideCardTitle}>
                                    <LockOutlined />
                                    {accessGateTitle}
                                </span>
                            }
                        >
                            <div className={styles.parseHintCard}>
                                <strong>{accessGateHint}</strong>
                                <span>{accessGateDesc}</span>
                            </div>
                        </Card>
                    </Col>
                </Row>
            ) : !data ? (
                <Row className={styles.replayGrid} gutter={[18, 18]}>
                    <Col className={styles.replayMainCol} lg={17} xs={24}>
                        <Card
                            className={`${styles.viewerCard} ${styles.parsingCard}`}
                            styles={{ body: { padding: 0 } }}
                        >
                            <div className={styles.canvasHeader}>
                                <div className={styles.replayMeta}>
                                    <span className={styles.replayKicker}>
                                        {pendingReplayKicker}
                                    </span>
                                    <strong>{pendingReplayTitle}</strong>
                                    <span>{gLang('replayViewer.prepareDesc')}</span>
                                </div>
                                <Space className={styles.replayStats} wrap>
                                    {routeReplayId && (
                                        <Tag>
                                            {gLang('replayViewer.recordTitle', {
                                                recordId: String(routeReplayId),
                                            })}
                                        </Tag>
                                    )}
                                </Space>
                            </div>
                            <div className={styles.parsingStage}>
                                <div className={styles.parsingBoardGrid}>
                                    <span />
                                    <span />
                                    <span />
                                    <span />
                                </div>
                                <div className={styles.parsingPanel}>
                                    <div
                                        className={`${styles.parsingIcon} ${job?.status === 'failed' ? styles.parsingIconFailed : ''}`}
                                    >
                                        {job?.status === 'failed' ? (
                                            <CloseCircleOutlined />
                                        ) : (
                                            <FileSearchOutlined />
                                        )}
                                    </div>
                                    <div className={styles.parsingCopy}>
                                        <strong>{parsingTitle}</strong>
                                        <span>{parsingDescription}</span>
                                    </div>
                                    <Progress
                                        percent={Math.min(parsingProgress, 100)}
                                        showInfo={false}
                                        status={job?.status === 'failed' ? 'exception' : 'active'}
                                    />
                                    {job?.status === 'failed' && (
                                        <Button
                                            onClick={() => void startReplayJob()}
                                            type="primary"
                                        >
                                            {gLang('replayViewer.retryParse')}
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </Card>
                    </Col>
                    <Col className={styles.replaySideCol} lg={7} xs={24}>
                        <Card
                            className={`${styles.sideCard} ${styles.parseSideCard}`}
                            title={
                                <span className={styles.sideCardTitle}>
                                    <FileSearchOutlined />
                                    {gLang('replayViewer.prepareProgress')}
                                </span>
                            }
                        >
                            <div className={styles.parseStepList}>
                                {parsingSteps.map((step, index) => {
                                    const active = index === activeParsingStep;
                                    const done =
                                        index < activeParsingStep ||
                                        loadingVisualizationData ||
                                        job?.status === 'succeeded';
                                    const failed = job?.status === 'failed' && active;
                                    return (
                                        <div
                                            className={`${styles.parseStepItem} ${active ? styles.parseStepItemActive : ''} ${done ? styles.parseStepItemDone : ''} ${failed ? styles.parseStepItemFailed : ''}`}
                                            key={step.label}
                                        >
                                            <i>{renderParsingStepIcon(index)}</i>
                                            <span>
                                                <strong>{step.label}</strong>
                                                <small>{step.description}</small>
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                            <div className={styles.parseHintCard}>
                                <strong>{gLang('replayViewer.parseHintTitle')}</strong>
                                <span>{parsingDescription}</span>
                            </div>
                            {job?.status === 'failed' && (
                                <Button block onClick={() => void startReplayJob()} type="primary">
                                    {gLang('replayViewer.retryParse')}
                                </Button>
                            )}
                        </Card>
                    </Col>
                </Row>
            ) : (
                <Row className={styles.replayGrid} gutter={[18, 18]}>
                    <Col className={styles.replayMainCol} lg={17} xs={24}>
                        <Card className={styles.viewerCard} styles={{ body: { padding: 0 } }}>
                            <div className={styles.canvasHeader}>
                                <div className={styles.replayMeta}>
                                    <span className={styles.replayKicker}>
                                        {gLang('replayViewer.nowViewing')}
                                        {getReplayGameName(data)}
                                    </span>
                                    <strong>
                                        {getReplayMapName(data)} —
                                        {formatReplayStartDate(
                                            recordInfo?.createTime ?? recordInfo?.uploadTime
                                        )}
                                    </strong>
                                    <span>
                                        {`${data.players.length} ${gLang('replayViewer.playersUnit')} · ${data.events.length} ${gLang('replayViewer.eventsUnit')}`}
                                    </span>
                                </div>
                                <Space className={styles.replayStats} wrap>
                                    <Tag>{`${visibleSelectedPlayerCount}/${data.players.length} ${gLang('replayViewer.visiblePlayersUnit')}`}</Tag>
                                </Space>
                            </div>
                            {winPrediction && (
                                <div className={styles.winPredictionBarOverlay}>
                                    <WinPredictionBar
                                        currentTick={currentTick}
                                        focusedPlayerTeam={focusedPlayerTeam}
                                        prediction={winPrediction}
                                    />
                                </div>
                            )}
                            <div className={styles.canvasStage}>
                                <ReplayCanvas
                                    currentTick={currentTick}
                                    onProjectorReady={handleProjectorReady}
                                    data={data}
                                    eliminations={eliminations}
                                    focusedPlayerId={focusedPlayerId}
                                    headIconUrls={headIconUrls}
                                    highlightFocusedPlayer={highlightFocusedPlayer}
                                    layerVisibility={layerVisibility}
                                    isDark={isDark}
                                    onCanvasReady={handleCanvasReady}
                                    selectedPlayers={selectedPlayers}
                                    trailTicks={trailSeconds * data.tickRate}
                                    viewOffset={viewOffset}
                                    viewZoom={viewZoom}
                                    onViewOffsetChange={setViewOffset}
                                    onViewZoomChange={setViewZoom}
                                />
                                <button
                                    aria-pressed={mapLegendOpen}
                                    className={styles.mapLegendToggle}
                                    onClick={() => setMapLegendOpen(value => !value)}
                                    type="button"
                                >
                                    <AppstoreOutlined />
                                    <span>{gLang('replayViewer.layer.title')}</span>
                                </button>
                                <div
                                    className={`${styles.mapLegendOverlay} ${mapLegendOpen ? styles.mapLegendOverlayOpen : ''}`}
                                >
                                    <MapLegend />
                                </div>
                                {broadcastEnabled && (
                                    <TacticalBroadcastOverlay
                                        broadcasts={tacticalBroadcasts}
                                        canvasHeight={600}
                                        canvasWidth={800}
                                        currentTick={currentTick}
                                        headIconUrls={headIconUrls}
                                        projector={projectorRef.current}
                                    />
                                )}
                            </div>
                            <ReplayPlaybackControls
                                currentTick={currentTick}
                                durationTicks={data.durationTicks}
                                events={data.events}
                                onPrevEvent={handlePrevEvent}
                                onNextEvent={handleNextEvent}
                                onResetView={handleResetView}
                                onSeekToTick={setCurrentTick}
                                onSpeedChange={setSpeed}
                                onTogglePlay={() => setPlaying(v => !v)}
                                onZoomChange={setViewZoom}
                                playing={playing}
                                speed={speed}
                                tickRate={data.tickRate}
                                viewZoom={viewZoom}
                            />
                        </Card>
                    </Col>
                    <Col className={styles.replaySideCol} lg={7} xs={24}>
                        <ReplaySidePanel
                            broadcastEnabled={broadcastEnabled}
                            broadcastDensity={broadcastDensity}
                            canExportVideo={Boolean(tacticalAccess?.features.videoExport)}
                            currentTick={currentTick}
                            activeImpactId={activeImpactId}
                            data={data}
                            eliminations={eliminations}
                            eventFilter={eventFilter}
                            events={data.events}
                            exportingVideo={exportingVideo}
                            exportProgress={exportProgress}
                            focusedPlayerId={focusedPlayerId}
                            focusedPlayerTeam={focusedPlayerTeam}
                            headIconUrls={headIconUrls}
                            highlightFocusedPlayer={highlightFocusedPlayer}
                            layerVisibility={layerVisibility}
                            onEventFilterChange={setEventFilter}
                            onBroadcastEnabledChange={setBroadcastEnabled}
                            onBroadcastDensityChange={v =>
                                setBroadcastDensity(v as BroadcastDensity)
                            }
                            onExportVideo={() => void exportReplayVideo()}
                            onHighlightFocusedChange={setHighlightFocusedPlayer}
                            onLayerVisibilityChange={setLayerVisibility}
                            onPlayersChange={setSelectedPlayers}
                            onPresetChange={handlePresetChange}
                            onSeekToTick={setCurrentTick}
                            onSpeedChange={setSpeed}
                            onTrailSecondsChange={setTrailSeconds}
                            players={data.players}
                            selectedPlayers={selectedPlayers}
                            speed={speed}
                            trailSeconds={trailSeconds}
                            tickRate={data.tickRate}
                            onImpactActive={setActiveImpactId}
                            ratingFrames={ratingFrames}
                            winPrediction={winPrediction}
                        />
                    </Col>
                </Row>
            )}
        </div>
    );
};

export default ReplayViewer;
