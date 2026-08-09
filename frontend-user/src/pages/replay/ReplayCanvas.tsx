import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gLang } from '@common/language';
import styles from './ReplayViewer.module.css';
import diamondIconUrl from '../../assets/replay/diamond.png';
import diamondSwordIconUrl from '../../assets/replay/diamond-sword.png';
import emeraldIconUrl from '../../assets/replay/emerald.png';
import redBedIconUrl from '../../assets/replay/red-bed.png';
import type { LayerVisibility, PlayerElimination, ReplayVisualizationDataset } from './replayViewer.types';
import {
    FOCUSED_PLAYER_ICON_SIZE,
    KILL_ICON_TICKS,
    MAX_VIEW_ZOOM,
    MIN_VIEW_ZOOM,
    PLAYER_ICON_SIZE,
    clamp,
    getPlayerTeamColor,
    resolveTeamLabel,
    createProjector,
    pointAtTick,
    pointRangeAtTick,
    type ReplayViewOffset,
} from './replayViewer.utils';

const RESPAWN_JUMP_THRESHOLD = 40; // blocks; jumps larger than this are death->spawn teleport

const REPLAY_ICON_URLS = {
    bed: redBedIconUrl,
    diamond: diamondIconUrl,
    diamondSword: diamondSwordIconUrl,
    emerald: emeraldIconUrl,
};

const MAP_CANVAS_PALETTE_LIGHT = {
    backgroundStart: '#f6efd8',
    backgroundMiddle: '#dfe8d5',
    backgroundEnd: '#c8e0df',
    grid: 'rgba(72, 91, 74, .16)',
    frame: 'rgba(58, 76, 63, .18)',
    frameInner: 'rgba(255, 255, 255, .38)',
    outlineMain: 'rgba(205, 139, 39, .88)',
    outlineMainGlow: 'rgba(205, 139, 39, .18)',
    outlineMainFillStart: 'rgba(205, 139, 39, .13)',
    outlineMainFillEnd: 'rgba(157, 111, 49, .075)',
    outlineMainHighlight: 'rgba(255, 248, 224, .62)',
    outlineSecondary: 'rgba(65, 159, 150, .72)',
    outlineSecondaryGlow: 'rgba(65, 159, 150, .12)',
    outlineSecondaryFillStart: 'rgba(65, 159, 150, .072)',
    outlineSecondaryFillEnd: 'rgba(113, 176, 157, .048)',
    outlineSecondaryHighlight: 'rgba(238, 250, 246, .36)',
    markerSurface: 'rgba(255, 255, 255, .68)',
    markerStroke: 'rgba(54, 66, 63, .86)',
    markerLeader: 'rgba(54, 66, 63, .30)',
    frameShadow: 'rgba(20, 83, 45, .10)',
};

const MAP_CANVAS_PALETTE_DARK = {
    backgroundStart: '#181b18',
    backgroundMiddle: '#1e2a22',
    backgroundEnd: '#19323a',
    grid: 'rgba(204, 222, 191, .11)',
    frame: 'rgba(219, 239, 212, .18)',
    frameInner: 'rgba(255, 255, 255, .12)',
    outlineMain: 'rgba(232, 166, 66, .82)',
    outlineMainGlow: 'rgba(232, 166, 66, .14)',
    outlineMainFillStart: 'rgba(232, 166, 66, .13)',
    outlineMainFillEnd: 'rgba(130, 95, 46, .11)',
    outlineMainHighlight: 'rgba(255, 230, 175, .35)',
    outlineSecondary: 'rgba(91, 194, 179, .66)',
    outlineSecondaryGlow: 'rgba(91, 194, 179, .10)',
    outlineSecondaryFillStart: 'rgba(91, 194, 179, .075)',
    outlineSecondaryFillEnd: 'rgba(64, 125, 122, .055)',
    outlineSecondaryHighlight: 'rgba(200, 255, 244, .24)',
    markerSurface: 'rgba(18, 25, 22, .70)',
    markerStroke: 'rgba(227, 238, 221, .78)',
    markerLeader: 'rgba(227, 238, 221, .24)',
    frameShadow: 'rgba(0, 0, 0, .22)',
};

type MapCanvasPalette = typeof MAP_CANVAS_PALETTE_LIGHT;

const loadCanvasImage = (src: string): Promise<HTMLImageElement | null> =>
    new Promise(resolve => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = src;
    });

const useReplayIcons = () => {
    const [icons, setIcons] = useState<Record<keyof typeof REPLAY_ICON_URLS, HTMLImageElement | null>>({
        bed: null,
        diamond: null,
        diamondSword: null,
        emerald: null,
    });

    useEffect(() => {
        let cancelled = false;
        Promise.all(
            Object.entries(REPLAY_ICON_URLS).map(async ([key, url]) => [key, await loadCanvasImage(url)] as const)
        ).then(entries => {
            if (!cancelled) {
                setIcons(Object.fromEntries(entries) as Record<keyof typeof REPLAY_ICON_URLS, HTMLImageElement | null>);
            }
        });
        return () => {
            cancelled = true;
        };
    }, []);

    return icons;
};

const drawDirectionPointer = (
    ctx: CanvasRenderingContext2D,
    point: { x: number; y: number },
    yaw: number | null,
    color: string,
    size = PLAYER_ICON_SIZE
) => {
    const angle = ((yaw ?? 0) + 90) * (Math.PI / 180);
    const radius = size / 2 + 7;
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(radius, 0);
    ctx.lineTo(radius - 7, -4);
    ctx.lineTo(radius - 7, 4);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(0,0,0,.28)';
    ctx.shadowBlur = 5;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,.92)';
    ctx.stroke();
    ctx.restore();
};

const drawPlayerIcon = (
    ctx: CanvasRenderingContext2D,
    point: { x: number; y: number },
    yaw: number | null,
    color: string,
    headImage?: HTMLImageElement | null,
    emphasized = false
) => {
    const size = emphasized ? FOCUSED_PLAYER_ICON_SIZE : PLAYER_ICON_SIZE;
    const radius = emphasized ? 8 : 6;
    if (emphasized) {
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(point.x, point.y, size / 2 + 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.30;
        ctx.beginPath();
        ctx.arc(point.x, point.y, size / 2 + 11, 0, Math.PI * 2);
        ctx.fillStyle = `${color}26`;
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
        ctx.fill();
        ctx.restore();
    }
    drawDirectionPointer(ctx, point, yaw, color, size);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.roundRect(point.x - size / 2, point.y - size / 2, size, size, radius);
    ctx.fillStyle = '#f5fbf2';
    ctx.fill();
    ctx.clip();
    if (headImage) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(headImage, point.x - size / 2, point.y - size / 2, size, size);
    } else {
        ctx.fillStyle = color;
        ctx.fillRect(point.x - size / 2, point.y - size / 2, size, size);
    }
    ctx.restore();
    ctx.save();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.roundRect(point.x - size / 2, point.y - size / 2, size, size, radius);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,.84)';
    ctx.stroke();
    ctx.restore();
};

const drawOpeningFocusBeacon = (
    ctx: CanvasRenderingContext2D,
    point: { x: number; y: number },
    color: string,
    tick: number,
    name?: string | null,
) => {    const myPositionLabel = gLang('tacticalAnalysis.replayLabels.myPosition');
    const label = name ? `${myPositionLabel} | ${name}` : myPositionLabel;
    const pulse = 0.5 + 0.5 * Math.sin(tick * 0.18);
    const ringRadius = 28 + pulse * 10;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.70 - pulse * 0.18;
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(point.x, point.y, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, ringRadius * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.font = '800 12px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const paddingX = 9;
    const textWidth = ctx.measureText(label).width;
    const pillWidth = textWidth + paddingX * 2;
    const pillHeight = 24;
    const pillX = point.x - pillWidth / 2;
    const pillY = point.y - ringRadius - 38;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y - ringRadius + 2);
    ctx.lineTo(point.x, pillY + pillHeight);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = 'rgba(10, 14, 20, .90)';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillWidth, pillHeight, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pillX + paddingX, pillY + pillHeight / 2 + 0.5);
    ctx.restore();
};

const drawImageIcon = (
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement | null | undefined,
    x: number,
    y: number,
    size: number,
    fallback: () => void
) => {
    if (!image) {
        fallback();
        return;
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
    ctx.restore();
};

const drawDestroyedMark = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(3, size * 0.12);
    ctx.strokeStyle = '#d81818';
    ctx.shadowColor = 'rgba(255,0,0,.45)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(x - size * 0.36, y - size * 0.36);
    ctx.lineTo(x + size * 0.36, y + size * 0.36);
    ctx.moveTo(x + size * 0.36, y - size * 0.36);
    ctx.lineTo(x - size * 0.36, y + size * 0.36);
    ctx.stroke();
    ctx.restore();
};

const drawMapOutline = (
    ctx: CanvasRenderingContext2D,
    data: ReplayVisualizationDataset,
    projector: ReturnType<typeof createProjector>,
    palette: MapCanvasPalette
) => {
    const components = data.mapOutline?.components ?? [];
    if (components.length === 0) return;

    const sortedComponents = [...components]
        .filter(component => component.polygon.length >= 3)
        .sort((a, b) => b.blockCount - a.blockCount);

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    sortedComponents.forEach((component, index) => {
        const polygon = component.polygon;
        const first = projector.toCanvas(polygon[0].x, polygon[0].z);
        const isMain = index === 0;

        ctx.beginPath();
        ctx.moveTo(first.x, first.y);
        for (let pointIndex = 1; pointIndex < polygon.length; pointIndex += 1) {
            const point = projector.toCanvas(polygon[pointIndex].x, polygon[pointIndex].z);
            ctx.lineTo(point.x, point.y);
        }
        ctx.closePath();

        const fillGradient = ctx.createLinearGradient(
            projector.offsetX,
            projector.offsetY,
            projector.offsetX + projector.drawWidth,
            projector.offsetY + projector.drawHeight
        );
        fillGradient.addColorStop(
            0,
            isMain ? palette.outlineMainFillStart : palette.outlineSecondaryFillStart
        );
        fillGradient.addColorStop(
            1,
            isMain ? palette.outlineMainFillEnd : palette.outlineSecondaryFillEnd
        );
        ctx.fillStyle = fillGradient;
        ctx.fill();

        ctx.shadowColor = isMain ? palette.outlineMainGlow : palette.outlineSecondaryGlow;
        ctx.shadowBlur = isMain ? 12 : 7;
        ctx.strokeStyle = isMain ? palette.outlineMain : palette.outlineSecondary;
        ctx.lineWidth = isMain ? 2.4 : 1.6;
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = isMain ? palette.outlineMainHighlight : palette.outlineSecondaryHighlight;
        ctx.lineWidth = 0.8;
        ctx.stroke();
    });

    ctx.restore();
};

const blockColor = (blockName: string) => {
    const name = blockName.toLowerCase();
    if (name.includes('wool')) return '#d84d4d';
    if (name.includes('plank') || name.includes('wood')) return '#b98245';
    if (name.includes('stone') || name.includes('end_stone')) return '#d8d1b5';
    if (name.includes('glass')) return '#8fd8ef';
    if (name.includes('obsidian')) return '#241b31';
    return '#8a6b4a';
};

type CanvasMarker = {
    anchorX: number;
    anchorY: number;
    radius: number;
    priority: number;
    draw: (point: { x: number; y: number }) => void;
};

type PlayerHitbox = {
    playerId: string;
    x: number;
    y: number;
    radius: number;
};

type PlayerInspectPopup = PlayerHitbox & {
    color: string;
    nickname: string;
    teamLabel: string;
};

type PlayerInspectStyle = React.CSSProperties & {
    '--player-color': string;
};

const layoutCanvasMarkers = <T extends CanvasMarker>(markers: T[]): Array<T & { x: number; y: number }> => {
    const placed: Array<T & { x: number; y: number }> = [];
    const offsets = [
        [0, 0],
        [7, -7],
        [-7, 7],
        [9, 5],
        [-9, -5],
        [0, -11],
        [0, 11],
        [12, 0],
        [-12, 0],
    ];

    markers
        .sort((a, b) => a.priority - b.priority)
        .forEach(marker => {
            let chosen = { x: marker.anchorX, y: marker.anchorY };
            for (const [offsetX, offsetY] of offsets) {
                const candidate = { x: marker.anchorX + offsetX, y: marker.anchorY + offsetY };
                const overlaps = placed.some(
                    item => Math.hypot(item.x - candidate.x, item.y - candidate.y) < item.radius + marker.radius + 2
                );
                if (!overlaps) {
                    chosen = candidate;
                    break;
                }
            }
            placed.push({ ...marker, ...chosen });
        });

    return placed;
};

export const ReplayCanvas: React.FC<{
    data: ReplayVisualizationDataset;
    currentTick: number;
    eliminations: Map<string, PlayerElimination>;
    focusedPlayerId: string | null;
    headIconUrls: Record<string, string | null>;
    isDark: boolean;
    selectedPlayers: string[];
    trailTicks: number;
    viewOffset: ReplayViewOffset;
    viewZoom: number;
    highlightFocusedPlayer: boolean;
    layerVisibility: LayerVisibility;
    onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
    onViewOffsetChange: React.Dispatch<React.SetStateAction<ReplayViewOffset>>;
    onViewZoomChange: React.Dispatch<React.SetStateAction<number>>;
    onProjectorReady?: (projector: (x: number, z: number) => { x: number; y: number }) => void;
}> = ({
    data,
    currentTick,
    eliminations,
    focusedPlayerId,
    headIconUrls,
    isDark,
    selectedPlayers,
    trailTicks,
    viewOffset,
    viewZoom,
    highlightFocusedPlayer,
    layerVisibility,
    onCanvasReady,
    onViewOffsetChange,
    onViewZoomChange,
    onProjectorReady,
}) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const playerHitboxesRef = useRef<PlayerHitbox[]>([]);
    const panStateRef = useRef<{ clientX: number; clientY: number; scale: number; moved: boolean } | null>(null);
    const suppressNextClickRef = useRef(false);
    const handleCanvasRef = useCallback((canvas: HTMLCanvasElement | null) => {
        canvasRef.current = canvas;
        onCanvasReady?.(canvas);
    }, [onCanvasReady]);
    const replayIcons = useReplayIcons();
    const palette = isDark ? MAP_CANVAS_PALETTE_DARK : MAP_CANVAS_PALETTE_LIGHT;
    const [headImages, setHeadImages] = useState<Record<string, HTMLImageElement | null>>({});
    const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(null);
    const [inspectPopup, setInspectPopup] = useState<PlayerInspectPopup | null>(null);
    const playersById = useMemo(
        () => new Map(data.players.map(player => [player.id, player])),
        [data.players]
    );
    const tracksByPlayer = useMemo(
        () => new Map(data.tracks.map(track => [track.playerId, track])),
        [data.tracks]
    );
    const activePlayerIds = useMemo(() => new Set(selectedPlayers), [selectedPlayers]);
    const sortedBlockDiffs = useMemo(
        () => [...data.blockDiffs].sort((a, b) => a.tick - b.tick),
        [data.blockDiffs]
    );
    const killEvents = useMemo(
        () => data.events
            .filter(event => event.type === 'player_kill')
            .sort((a, b) => a.tick - b.tick),
        [data.events]
    );

    const findPlayerHitbox = useCallback((clientX: number, clientY: number) => {
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return null;
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        let nearest: PlayerHitbox | null = null;
        let nearestDistance = Number.POSITIVE_INFINITY;
        for (const hitbox of playerHitboxesRef.current) {
            const distance = Math.hypot(hitbox.x - x, hitbox.y - y);
            if (distance <= Math.max(hitbox.radius + 8, 18) && distance < nearestDistance) {
                nearest = hitbox;
                nearestDistance = distance;
            }
        }
        return nearest;
    }, []);

    const handleCanvasClick = useCallback((event: React.MouseEvent<HTMLCanvasElement>) => {
        if (suppressNextClickRef.current) {
            suppressNextClickRef.current = false;
            return;
        }
        const hitbox = findPlayerHitbox(event.clientX, event.clientY);
        setInspectedPlayerId(hitbox?.playerId ?? null);
        if (!hitbox) setInspectPopup(null);
    }, [findPlayerHitbox]);

    const handleCanvasMouseMove = useCallback((event: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const panState = panStateRef.current;
        if (panState) {
            const deltaX = event.clientX - panState.clientX;
            const deltaY = event.clientY - panState.clientY;
            if (Math.hypot(deltaX, deltaY) > 1) {
                panState.moved = true;
                onViewOffsetChange(previous => ({
                    x: previous.x - deltaX / panState.scale,
                    z: previous.z - deltaY / panState.scale,
                }));
                panState.clientX = event.clientX;
                panState.clientY = event.clientY;
            }
            canvas.style.cursor = 'grabbing';
            return;
        }
        canvas.style.cursor = findPlayerHitbox(event.clientX, event.clientY) ? 'pointer' : 'grab';
    }, [findPlayerHitbox, onViewOffsetChange]);

    const handleCanvasMouseDown = useCallback((event: React.MouseEvent<HTMLCanvasElement>) => {
        if (event.button !== 0 || findPlayerHitbox(event.clientX, event.clientY)) return;
        const canvas = canvasRef.current;
        const rect = canvas?.getBoundingClientRect();
        if (!canvas || !rect) return;
        const projector = createProjector(data, rect.width, rect.height, selectedPlayers, viewZoom, viewOffset);
        panStateRef.current = {
            clientX: event.clientX,
            clientY: event.clientY,
            scale: projector.scale,
            moved: false,
        };
        canvas.style.cursor = 'grabbing';
        event.preventDefault();
    }, [data, findPlayerHitbox, selectedPlayers, viewOffset, viewZoom]);

    const stopPanning = useCallback(() => {
        if (panStateRef.current?.moved) {
            suppressNextClickRef.current = true;
        }
        panStateRef.current = null;
        const canvas = canvasRef.current;
        if (canvas) canvas.style.cursor = 'grab';
    }, []);

    const handleCanvasMouseUp = useCallback(() => {
        stopPanning();
    }, [stopPanning]);

    const beginTouchPan = useCallback((clientX: number, clientY: number) => {
        if (findPlayerHitbox(clientX, clientY)) return false;
        const canvas = canvasRef.current;
        const rect = canvas?.getBoundingClientRect();
        if (!canvas || !rect) return false;
        const projector = createProjector(data, rect.width, rect.height, selectedPlayers, viewZoom, viewOffset);
        panStateRef.current = {
            clientX,
            clientY,
            scale: projector.scale,
            moved: false,
        };
        canvas.style.cursor = 'grabbing';
        return true;
    }, [data, findPlayerHitbox, selectedPlayers, viewOffset, viewZoom]);

    const moveTouchPan = useCallback((clientX: number, clientY: number) => {
        const panState = panStateRef.current;
        if (!panState) return false;
        const deltaX = clientX - panState.clientX;
        const deltaY = clientY - panState.clientY;
        if (Math.hypot(deltaX, deltaY) > 1) {
            panState.moved = true;
            onViewOffsetChange(previous => ({
                x: previous.x - deltaX / panState.scale,
                z: previous.z - deltaY / panState.scale,
            }));
            panState.clientX = clientX;
            panState.clientY = clientY;
        }
        return true;
    }, [onViewOffsetChange]);

    const handleCanvasTouchStart = useCallback((event: React.TouchEvent<HTMLCanvasElement>) => {
        if (event.touches.length !== 1) return;
        const touch = event.touches[0];
        if (beginTouchPan(touch.clientX, touch.clientY)) {
            event.preventDefault();
        }
    }, [beginTouchPan]);

    const handleCanvasTouchMove = useCallback((event: React.TouchEvent<HTMLCanvasElement>) => {
        if (event.touches.length !== 1) return;
        const touch = event.touches[0];
        if (moveTouchPan(touch.clientX, touch.clientY)) {
            event.preventDefault();
        }
    }, [moveTouchPan]);

    const handleCanvasTouchEnd = useCallback(() => {
        stopPanning();
    }, [stopPanning]);

    const handleCanvasWheel = useCallback((event: React.WheelEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        const rect = canvas?.getBoundingClientRect();
        if (!canvas || !rect) return;
        event.preventDefault();
        const zoomFactor = event.deltaY > 0 ? 0.9 : 1.12;
        const nextZoom = clamp(Number((viewZoom * zoomFactor).toFixed(3)), MIN_VIEW_ZOOM, MAX_VIEW_ZOOM);
        if (nextZoom === viewZoom) return;
        const localX = event.clientX - rect.left;
        const localY = event.clientY - rect.top;
        const before = createProjector(data, rect.width, rect.height, selectedPlayers, viewZoom, viewOffset)
            .toWorld(localX, localY);
        const after = createProjector(data, rect.width, rect.height, selectedPlayers, nextZoom, viewOffset)
            .toWorld(localX, localY);
        onViewOffsetChange(previous => ({
            x: previous.x + before.x - after.x,
            z: previous.z + before.z - after.z,
        }));
        onViewZoomChange(nextZoom);
    }, [data, onViewOffsetChange, onViewZoomChange, selectedPlayers, viewOffset, viewZoom]);

    useEffect(() => {
        let cancelled = false;
        Promise.all(
            Object.entries(headIconUrls)
                .filter((entry): entry is [string, string] => Boolean(entry[1]))
                .map(async ([playerId, url]) => [playerId, await loadCanvasImage(url)] as const)
        ).then(entries => {
            if (!cancelled) {
                setHeadImages(Object.fromEntries(entries));
            }
        });
        return () => {
            cancelled = true;
        };
    }, [headIconUrls]);

    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext('2d');
        if (!canvas || !context) return;

        const rect = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor(rect.width * dpr);
        canvas.height = Math.floor(rect.height * dpr);
        context.setTransform(dpr, 0, 0, dpr, 0, 0);

        const width = rect.width;
        const height = rect.height;
        const projector = createProjector(data, width, height, selectedPlayers, viewZoom, viewOffset);
        onProjectorReady?.((x, z) => projector.toCanvas(x, z));

        context.clearRect(0, 0, width, height);
        const gradient = context.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, palette.backgroundStart);
        gradient.addColorStop(0.48, palette.backgroundMiddle);
        gradient.addColorStop(1, palette.backgroundEnd);
        context.fillStyle = gradient;
        context.fillRect(0, 0, width, height);

        context.save();
        context.globalAlpha = 1;
        context.globalAlpha = 0.4;
        context.strokeStyle = palette.grid;
        context.lineWidth = 1;
        const gridStep = Math.max(12, 16 * projector.scale);
        let gridStartX = projector.offsetX % gridStep;
        let gridStartY = projector.offsetY % gridStep;
        if (gridStartX > 0) gridStartX -= gridStep;
        if (gridStartY > 0) gridStartY -= gridStep;
        for (let x = gridStartX; x <= width; x += gridStep) {
            context.beginPath();
            context.moveTo(x, 0);
            context.lineTo(x, height);
            context.stroke();
        }
        for (let y = gridStartY; y <= height; y += gridStep) {
            context.beginPath();
            context.moveTo(0, y);
            context.lineTo(width, y);
            context.stroke();
        }
        context.restore();

        context.save();
        if (layerVisibility.outline) drawMapOutline(context, data, projector, palette);
        const destroyedBedMarkers: Array<{ x: number; y: number; size: number }> = [];
        const landmarks = data.landmarks;
        if (landmarks && (layerVisibility.generators || layerVisibility.beds || layerVisibility.spawns)) {
            const landmarkMarkers: CanvasMarker[] = [];
            const destroyedTeams = new Set(
                data.events
                    .filter(event => event.type === 'bed_destroy' && event.tick <= currentTick && event.team)
                    .map(event => String(event.team))
            );
            if (layerVisibility.generators) for (const generator of landmarks.generators) {
                const p = projector.toCanvas(generator.x, generator.z);
                const type = String(generator.type || '').toLowerCase();
                const image = type === 'emerald' ? replayIcons.emerald : type === 'diamond' ? replayIcons.diamond : null;
                const size = type === 'emerald' || type === 'diamond' ? 16 : 10;
                landmarkMarkers.push({
                    anchorX: p.x,
                    anchorY: p.y,
                    radius: size / 2,
                    priority: type === 'emerald' || type === 'diamond' ? 2 : 5,
                    draw: point => {
                        drawImageIcon(context, image, point.x, point.y, size, () => {
                            context.beginPath();
                            context.arc(point.x, point.y, type === 'gold' ? 4 : 3.5, 0, Math.PI * 2);
                            context.fillStyle = type === 'gold' ? '#d8a91f' : '#bd8455';
                            context.fill();
                            context.strokeStyle = palette.markerStroke;
                            context.lineWidth = 1.3;
                            context.stroke();
                        });
                    },
                });
            }
            if (layerVisibility.beds) for (const bed of landmarks.beds) {
                const p = projector.toCanvas(bed.x, bed.z);
                const destroyed = bed.team ? destroyedTeams.has(bed.team) : false;
                const size = 18;
                landmarkMarkers.push({
                    anchorX: p.x,
                    anchorY: p.y,
                    radius: size / 2,
                    priority: 1,
                    draw: point => {
                        context.save();
                        context.globalAlpha = destroyed ? 0.42 : 1;
                        drawImageIcon(context, replayIcons.bed, point.x, point.y, size, () => {
                            context.fillStyle = '#d94b45';
                            context.fillRect(point.x - 8, point.y - 5, 16, 10);
                            context.fillStyle = '#fff6ea';
                            context.fillRect(point.x - 7, point.y - 4, 5, 8);
                        });
                        context.restore();
                        if (destroyed) {
                            destroyedBedMarkers.push({ x: point.x, y: point.y, size });
                        }
                    },
                });
            }
            if (layerVisibility.spawns) for (const spawn of landmarks.spawns) {
                const p = projector.toCanvas(spawn.x, spawn.z);
                landmarkMarkers.push({
                    anchorX: p.x,
                    anchorY: p.y,
                    radius: 5,
                    priority: 4,
                    draw: point => {
                        context.beginPath();
                        context.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
                        context.fillStyle = palette.markerSurface;
                        context.fill();
                        context.strokeStyle = palette.markerStroke;
                        context.lineWidth = 1.4;
                        context.stroke();
                    },
                });
            }
            layoutCanvasMarkers(landmarkMarkers).forEach(marker => {
                if (Math.hypot(marker.x - marker.anchorX, marker.y - marker.anchorY) > 1) {
                    context.save();
                    context.strokeStyle = palette.markerLeader;
                    context.lineWidth = 1;
                    context.beginPath();
                    context.moveTo(marker.anchorX, marker.anchorY);
                    context.lineTo(marker.x, marker.y);
                    context.stroke();
                    context.restore();
                }
                marker.draw(marker);
            });
        }

        if (layerVisibility.blocks && sortedBlockDiffs.length > 0) {
            const blockState = new Map<string, { x: number; y: number; z: number; blockName: string }>();
            for (const diff of sortedBlockDiffs) {
                if (diff.tick > currentTick) break;
                const key = `${diff.x}:${diff.y}:${diff.z}`;
                if (diff.action === 'remove') {
                    blockState.delete(key);
                } else {
                    blockState.set(key, diff);
                }
            }
            const blockSize = clamp(projector.scale * 0.9, 2, 5);
            context.save();
            context.globalAlpha = 0.40;
            for (const block of blockState.values()) {
                const p = projector.toCanvas(block.x + 0.5, block.z + 0.5);
                context.fillStyle = blockColor(block.blockName);
                context.fillRect(p.x - blockSize / 2, p.y - blockSize / 2, blockSize, blockSize);
            }
            context.restore();
        }

        const shouldDimOtherPlayers = Boolean(
            highlightFocusedPlayer &&
            focusedPlayerId &&
            activePlayerIds.has(focusedPlayerId)
        );
        const playerMarkers: Array<CanvasMarker & { playerId: string; color: string; dimmed: boolean }> = [];
        const orderedTracks = shouldDimOtherPlayers
            ? [...data.tracks].sort((left, right) => Number(left.playerId === focusedPlayerId) - Number(right.playerId === focusedPlayerId))
            : data.tracks;
        for (const track of orderedTracks) {
            if (!activePlayerIds.has(track.playerId)) continue;
            const elimination = eliminations.get(track.playerId);
            const isEliminated = elimination && currentTick >= elimination.tick;
            // For eliminated players, show a grey icon at death location for 3 seconds then hide
            if (isEliminated) {
                const deathAge = currentTick - elimination.tick;
                if (deathAge > 60) continue; // hide after ~3 seconds
                const deathPoint = pointAtTick(track.points, elimination.tick);
                if (deathPoint) {
                    const dp = projector.toCanvas(deathPoint.x, deathPoint.z);
                    context.save();
                    context.globalAlpha = Math.max(0, 1 - deathAge / 60);
                    drawPlayerIcon(context, dp, deathPoint.yaw, '#888888', headImages[track.playerId], false);
                    // X mark over head
                    context.strokeStyle = '#e74c3c';
                    context.lineWidth = 2.5;
                    const s = 6;
                    context.beginPath(); context.moveTo(dp.x - s, dp.y - s); context.lineTo(dp.x + s, dp.y + s); context.stroke();
                    context.beginPath(); context.moveTo(dp.x + s, dp.y - s); context.lineTo(dp.x - s, dp.y + s); context.stroke();
                    context.restore();
                }
                continue;
            }
            const player = playersById.get(track.playerId);
            const color = getPlayerTeamColor(player ?? {});
            const currentPlayer = track.playerId === focusedPlayerId;
            const focused = highlightFocusedPlayer && currentPlayer;
            const dimmed = shouldDimOtherPlayers && !currentPlayer;
            const trailRange = pointRangeAtTick(track.points, currentTick - trailTicks, currentTick);
            if (trailRange && trailRange.endIndex - trailRange.startIndex >= 1) {
                const trailLength = trailRange.endIndex - trailRange.startIndex + 1;
                for (let index = trailRange.startIndex + 1; index <= trailRange.endIndex; index += 1) {
                    const fromPoint = track.points[index - 1];
                    const toPoint = track.points[index];
                    if ((toPoint as any).isSpectator) continue;
                    // Break trail on large position jumps (death -> spawn teleport)
                    const jumpDist = Math.hypot(toPoint.x - fromPoint.x, toPoint.z - fromPoint.z);
                    if (jumpDist > RESPAWN_JUMP_THRESHOLD) continue;
                    const from = projector.toCanvas(fromPoint.x, fromPoint.z);
                    const to = projector.toCanvas(toPoint.x, toPoint.z);
                    const trailProgress = (index - trailRange.startIndex) / trailLength;
                    context.save();
                    if (focused) {
                        context.shadowColor = color;
                        context.shadowBlur = 5;
                    }
                    context.globalAlpha = focused
                        ? clamp(trailProgress, 0.34, 0.82)
                        : dimmed
                            ? clamp(trailProgress, 0.02, 0.10)
                            : clamp(trailProgress, 0.04, 0.22);
                    context.strokeStyle = color;
                    context.lineWidth = focused ? 4.4 : dimmed ? 1.8 : 2.5;
                    context.lineCap = 'round';
                    context.beginPath();
                    context.moveTo(from.x, from.y);
                    context.lineTo(to.x, to.y);
                    context.stroke();
                    context.restore();
                }
                context.globalAlpha = 1;
            }
            const currentPoint = pointAtTick(track.points, currentTick);
            if (currentPoint && !(currentPoint as any).isSpectator) {
                const p = projector.toCanvas(currentPoint.x, currentPoint.z);
                const playerName = player?.nickname ?? track.playerId;
                playerMarkers.push({
                    anchorX: p.x,
                    anchorY: p.y,
                    radius: (focused ? FOCUSED_PLAYER_ICON_SIZE : PLAYER_ICON_SIZE) / 2,
                    priority: focused ? -2 : currentPlayer ? -1 : 0,
                    playerId: track.playerId,
                    color,
                    dimmed,
                    draw: point => {
                        context.save();
                        if (dimmed) context.globalAlpha = 0.62;
                        if (focused && currentTick <= 240) {
                            drawOpeningFocusBeacon(context, point, color, currentTick, playerName);
                        }
                        drawPlayerIcon(context, point, currentPoint.yaw, color, headImages[track.playerId], focused);
                        context.restore();
                    },
                });
            }
        }
        const laidOutPlayerMarkers = layoutCanvasMarkers(playerMarkers);
        playerHitboxesRef.current = laidOutPlayerMarkers.map(marker => ({
            playerId: marker.playerId,
            x: marker.x,
            y: marker.y,
            radius: marker.radius,
        }));
        const inspectedMarker = inspectedPlayerId
            ? laidOutPlayerMarkers.find(marker => marker.playerId === inspectedPlayerId)
            : null;
        if (inspectedPlayerId && inspectedMarker) {
            const player = playersById.get(inspectedPlayerId);
            const nextPopup = {
                playerId: inspectedPlayerId,
                x: inspectedMarker.x,
                y: inspectedMarker.y,
                radius: inspectedMarker.radius,
                color: inspectedMarker.color,
                nickname: player?.nickname ?? inspectedPlayerId,
                teamLabel: resolveTeamLabel(player?.team ?? '', player?.teamLabel),
            };
            setInspectPopup(previous => {
                if (
                    previous?.playerId === nextPopup.playerId &&
                    previous.nickname === nextPopup.nickname &&
                    previous.teamLabel === nextPopup.teamLabel &&
                    previous.color === nextPopup.color &&
                    Math.abs(previous.x - nextPopup.x) < 0.25 &&
                    Math.abs(previous.y - nextPopup.y) < 0.25
                ) {
                    return previous;
                }
                return nextPopup;
            });
        } else if (inspectedPlayerId) {
            setInspectPopup(previous => previous ? null : previous);
        }
        laidOutPlayerMarkers.forEach(marker => {
            if (Math.hypot(marker.x - marker.anchorX, marker.y - marker.anchorY) > 1) {
                context.save();
                context.strokeStyle = palette.markerLeader;
                context.lineWidth = 1;
                context.beginPath();
                context.moveTo(marker.anchorX, marker.anchorY);
                context.lineTo(marker.x, marker.y);
                context.stroke();
                context.restore();
            }
            marker.draw(marker);
        });

        destroyedBedMarkers.forEach(marker => drawDestroyedMark(context, marker.x, marker.y, marker.size));

        if (layerVisibility.killIcons) for (const event of killEvents) {
            if (event.tick > currentTick) break;
            const age = currentTick - event.tick;
            if (age > KILL_ICON_TICKS) continue;
            const playerId = event.actor || event.victim;
            if (!playerId || !activePlayerIds.has(playerId)) continue;
            const track = tracksByPlayer.get(playerId);
            if (!track) continue;
            const point = pointAtTick(track.points, Math.min(currentTick, event.tick + 10));
            if (!point) continue;
            const p = projector.toCanvas(point.x, point.z);
            const wobble = Math.sin(age * 0.45) * 4;
            const lift = 20 + Math.sin((age / KILL_ICON_TICKS) * Math.PI) * 10;
            context.save();
            context.globalAlpha = clamp(1 - age / KILL_ICON_TICKS, 0, 1);
            context.translate(p.x + wobble, p.y - lift);
            context.rotate(-0.65 + Math.sin(age * 0.3) * 0.18);
            drawImageIcon(context, replayIcons.diamondSword, 0, 0, 24, () => {
                context.strokeStyle = '#38bdf8';
                context.lineWidth = 4;
                context.beginPath();
                context.moveTo(-8, 8);
                context.lineTo(8, -8);
                context.stroke();
            });
            context.restore();
        }
        context.restore();

    }, [activePlayerIds, currentTick, data, eliminations, focusedPlayerId, headImages, highlightFocusedPlayer, inspectedPlayerId, layerVisibility, isDark, killEvents, playersById, replayIcons, selectedPlayers, sortedBlockDiffs, tracksByPlayer, trailTicks, viewOffset, viewZoom, onProjectorReady]);

    const inspectedPlayerHeadUrl = inspectPopup ? headIconUrls[inspectPopup.playerId] : null;

    return (
        <>
            <canvas
                ref={handleCanvasRef}
                className={styles.canvas}
                onClick={handleCanvasClick}
                onMouseDown={handleCanvasMouseDown}
                onMouseLeave={() => {
                    panStateRef.current = null;
                    if (canvasRef.current) canvasRef.current.style.cursor = 'default';
                }}
                onMouseMove={handleCanvasMouseMove}
                onMouseUp={handleCanvasMouseUp}
                onTouchCancel={handleCanvasTouchEnd}
                onTouchEnd={handleCanvasTouchEnd}
                onTouchMove={handleCanvasTouchMove}
                onTouchStart={handleCanvasTouchStart}
                onWheel={handleCanvasWheel}
            />
            {inspectPopup && (
                <div
                    className={styles.playerInspectPopup}
                    style={{
                        '--player-color': inspectPopup.color,
                        left: inspectPopup.x,
                        top: inspectPopup.y,
                    } as PlayerInspectStyle}
                >
                    <span className={styles.playerInspectAvatar}>
                        {inspectedPlayerHeadUrl ? (
                            <img alt="" src={inspectedPlayerHeadUrl} />
                        ) : (
                            inspectPopup.nickname.slice(0, 1).toUpperCase()
                        )}
                    </span>
                    <span className={styles.playerInspectText}>
                        <strong>{inspectPopup.nickname}</strong>
                        <small>{inspectPopup.teamLabel}</small>
                    </span>
                    <button
                        aria-label={gLang('replayViewer.closePlayerInspect')}
                        onClick={() => {
                            setInspectedPlayerId(null);
                            setInspectPopup(null);
                        }}
                        type="button"
                    >
                        &times;
                    </button>
                </div>
            )}
        </>
    );
};
