import { CloseCircleOutlined, VideoCameraOutlined } from '@ant-design/icons';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { gLang } from '../../language';
import { useTheme, type ThemeColorConfig } from '../../contexts/ThemeContext';

interface VideoPlayerProps {
    src: string;
    width: number;
    height: number;
}

/** 将 intrinsic 宽高比的最大矩形放入视口（与 object-fit: contain 一致） */
function computeContainVideoRect(
    intrinsicW: number,
    intrinsicH: number,
    portW: number,
    portH: number
): { left: number; top: number; width: number; height: number } {
    if (portW <= 0 || portH <= 0) {
        return { left: 0, top: 0, width: 0, height: 0 };
    }
    if (intrinsicW <= 0 || intrinsicH <= 0) {
        return { left: 0, top: 0, width: portW, height: portH };
    }
    const ar = intrinsicW / intrinsicH;
    let boxW: number;
    let boxH: number;
    if (portW / portH > ar) {
        boxH = portH;
        boxW = boxH * ar;
    } else {
        boxW = portW;
        boxH = boxW / ar;
    }
    const left = (portW - boxW) / 2;
    const top = (portH - boxH) / 2;
    return { left, top, width: boxW, height: boxH };
}

function getViewportSize(): { w: number; h: number } {
    if (typeof window === 'undefined') return { w: 0, h: 0 };
    const vv = window.visualViewport;
    return {
        w: Math.round(vv?.width ?? window.innerWidth),
        h: Math.round(vv?.height ?? window.innerHeight),
    };
}

/** 非视频区遮罩颜色（黑色半透明，盖住背后页面） */
const LETTERBOX_MASK = 'rgba(0, 0, 0, 0.72)';

function buildModalStyles(isDark: boolean, getThemeColor: (config: ThemeColorConfig) => string) {
    return {
        /** 根层仅用于定位，不挡点击；由四边遮罩与视频层接收事件 */
        overlayRoot: {
            position: 'fixed' as const,
            inset: 0,
            width: '100vw',
            minHeight: '100vh',
            height: '100dvh',
            margin: 0,
            padding: 0,
            zIndex: 'var(--ec-z-fullscreen)',
            pointerEvents: 'none' as const,
        },
        /** 出错时整屏可点关闭 */
        errorBackdrop: {
            position: 'fixed' as const,
            inset: 0,
            width: '100vw',
            minHeight: '100vh',
            height: '100dvh',
            margin: 0,
            padding: 0,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.92)' : 'rgba(0, 0, 0, 0.82)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 'var(--ec-z-fullscreen)',
        },
        errorPanel: {
            position: 'relative' as const,
            boxSizing: 'border-box' as const,
            maxWidth: 'min(90vw, 400px)',
            margin: 24,
            padding: '40px 24px 24px',
            borderRadius: 8,
            backgroundColor: getThemeColor({ light: '#fff', dark: '#141414' }),
            pointerEvents: 'auto' as const,
        },
        /** 全屏关闭：白色图标，与深浅色模式无关 */
        closeButton: {
            position: 'fixed' as const,
            top: 12,
            right: 12,
            background: 'rgba(0, 0, 0, 0.45)',
            border: 'none',
            borderRadius: '50%',
            width: 36,
            height: 36,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            fontSize: 'var(--ec-font-lg)',
            cursor: 'pointer',
            zIndex: 'var(--ec-z-fullscreen)',
            pointerEvents: 'auto' as const,
        },
        errorContainer: {
            display: 'flex',
            flexDirection: 'column' as const,
            justifyContent: 'center',
            alignItems: 'center',
            padding: '8px 0',
        },
        errorIcon: {
            fontSize: '48px',
            marginBottom: '20px',
        },
        errorText: {
            fontSize: 'var(--ec-font-md)',
            color: getThemeColor({ light: '#666', dark: 'rgba(255, 255, 255, 0.7)' }),
            marginBottom: '30px',
            textAlign: 'center' as const,
        },
        downloadButton: {
            padding: '10px 30px',
            fontSize: 'var(--ec-font-md)',
            backgroundColor: '#1890ff',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
        },
    };
}

const VideoPlayerComponent: React.FC<VideoPlayerProps> = ({ src, width, height }) => {
    const { isDark, getThemeColor } = useTheme();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [videoError, setVideoError] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    /** 视频「画面+控件」所在矩形（与 contain 一致），用于四边遮罩 */
    const [videoFrame, setVideoFrame] = useState<{
        left: number;
        top: number;
        width: number;
        height: number;
    } | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    const triggerRef = useRef<HTMLDivElement>(null);

    const handlePreviewClick = () => {
        setIsModalOpen(true);
        setVideoError(false);
        setErrorMessage('');
        setVideoFrame(null);
    };

    const updateVideoFrame = useCallback(() => {
        if (typeof window === 'undefined') return;
        const { w, h } = getViewportSize();
        const v = videoRef.current;
        const iw = v && v.videoWidth > 0 ? v.videoWidth : 16;
        const ih = v && v.videoHeight > 0 ? v.videoHeight : 9;
        setVideoFrame(computeContainVideoRect(iw, ih, w, h));
    }, []);

    // 模态打开且视频节点挂载后再 load/play（Portal 后 ref 在 effect 中才可用）
    useEffect(() => {
        if (!isModalOpen || videoError) return;
        const el = videoRef.current;
        if (!el) return;
        el.load();
        el.play().catch(() => {
            setErrorMessage(gLang('videoPlayer.playFailedHint'));
        });
    }, [isModalOpen, src, videoError]);

    useEffect(() => {
        if (!isModalOpen || videoError) return;
        updateVideoFrame();
        const onResize = () => updateVideoFrame();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
        return () => {
            window.removeEventListener('resize', onResize);
            window.visualViewport?.removeEventListener('resize', onResize);
        };
    }, [isModalOpen, videoError, updateVideoFrame]);

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setVideoError(false);
        setVideoFrame(null);
        if (videoRef.current) {
            videoRef.current.pause();
            videoRef.current.currentTime = 0;
        }
        triggerRef.current?.focus();
    };

    const handleVideoError = () => {
        setVideoError(true);
        setErrorMessage(gLang('videoPlayer.formatHint'));
    };

    const handleDownload = () => {
        const link = document.createElement('a');
        link.href = src;
        link.download = src.split('/').pop() || 'video';
        link.click();
    };

    useEffect(() => {
        const handleFullScreenChange = () => {
            if (!document.fullscreenElement) {
                setIsModalOpen(false);
            }
        };

        document.addEventListener('fullscreenchange', handleFullScreenChange);
        return () => {
            document.removeEventListener('fullscreenchange', handleFullScreenChange);
        };
    }, []);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                handleCloseModal();
            }
        };

        if (isModalOpen) {
            document.addEventListener('keydown', handleKeyDown);
            closeButtonRef.current?.focus();
        } else {
            document.removeEventListener('keydown', handleKeyDown);
        }

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isModalOpen]);

    const portalStyles = useMemo(() => buildModalStyles(isDark, getThemeColor), [isDark, getThemeColor]);

    /** 元数据未到时用 16:9 占位，避免首帧不显示视频 */
    const letterboxFrame = useMemo(() => {
        if (!isModalOpen || videoError) return null;
        const { w, h } = getViewportSize();
        if (w <= 0 || h <= 0) return null;
        if (videoFrame) return videoFrame;
        return computeContainVideoRect(16, 9, w, h);
    }, [isModalOpen, videoError, videoFrame]);

    const maskCommon: React.CSSProperties = {
        position: 'fixed',
        backgroundColor: LETTERBOX_MASK,
        // 全屏层内的较低层（四边遮罩）：低于关闭按钮的 fullscreen，视频容器靠 DOM 顺序在其上
        zIndex: 'var(--ec-z-popover)',
        pointerEvents: 'auto',
    };

    const renderLetterboxMasks = (r: { left: number; top: number; width: number; height: number }) => {
        const { w: pw, h: ph } = getViewportSize();
        const left = Math.floor(r.left);
        const top = Math.floor(r.top);
        const vw = Math.ceil(r.width);
        const vh = Math.ceil(r.height);
        return (
            <>
                <div
                    style={{ ...maskCommon, top: 0, left: 0, width: pw, height: top }}
                    onClick={handleCloseModal}
                    aria-hidden
                />
                <div
                    style={{
                        ...maskCommon,
                        top,
                        left: 0,
                        width: Math.max(0, left),
                        height: vh,
                    }}
                    onClick={handleCloseModal}
                    aria-hidden
                />
                <div
                    style={{
                        ...maskCommon,
                        top,
                        left: left + vw,
                        width: Math.max(0, pw - left - vw),
                        height: vh,
                    }}
                    onClick={handleCloseModal}
                    aria-hidden
                />
                <div
                    style={{
                        ...maskCommon,
                        top: top + vh,
                        left: 0,
                        width: pw,
                        height: Math.max(0, ph - top - vh),
                    }}
                    onClick={handleCloseModal}
                    aria-hidden
                />
            </>
        );
    };

    return (
        <div>
            <div
                ref={triggerRef}
                tabIndex={-1}
                style={{
                    width,
                    height,
                    cursor: 'pointer',
                    background: getThemeColor({ light: '#f0f0f0', dark: '#303030' }),
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    color: getThemeColor({ light: 'rgba(0,0,0,0.45)', dark: 'rgba(255,255,255,0.55)' }),
                }}
                onClick={handlePreviewClick}
            >
                <VideoCameraOutlined />
            </div>

            {isModalOpen &&
                typeof document !== 'undefined' &&
                createPortal(
                    <>
                        {videoError ? (
                            <div
                                style={portalStyles.errorBackdrop}
                                onClick={handleCloseModal}
                                role="dialog"
                                aria-modal="true"
                            >
                                <div
                                    style={portalStyles.errorPanel}
                                    onClick={e => e.stopPropagation()}
                                    role="document"
                                >
                                    <button
                                        ref={closeButtonRef}
                                        type="button"
                                        style={{
                                            ...portalStyles.closeButton,
                                            position: 'absolute',
                                            top: 8,
                                            right: 8,
                                        }}
                                        onClick={handleCloseModal}
                                    >
                                        <CloseCircleOutlined />
                                    </button>
                                    <div style={portalStyles.errorContainer}>
                                        <div style={portalStyles.errorIcon}>⚠️</div>
                                        <div style={portalStyles.errorText}>{errorMessage}</div>
                                        <button
                                            type="button"
                                            style={portalStyles.downloadButton}
                                            onClick={handleDownload}
                                        >
                                            {gLang('videoPlayer.downloadVideo')}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div style={portalStyles.overlayRoot} role="dialog" aria-modal="true">
                                {letterboxFrame && renderLetterboxMasks(letterboxFrame)}
                                <button
                                    ref={closeButtonRef}
                                    type="button"
                                    style={portalStyles.closeButton}
                                    onClick={handleCloseModal}
                                >
                                    <CloseCircleOutlined />
                                </button>
                                {letterboxFrame && (
                                    <div
                                        style={{
                                            position: 'fixed',
                                            left: letterboxFrame.left,
                                            top: letterboxFrame.top,
                                            width: letterboxFrame.width,
                                            height: letterboxFrame.height,
                                            // 全屏层内的较低层（视频容器）：与遮罩同级靠 DOM 顺序置顶，低于关闭按钮的 fullscreen
                                            zIndex: 'var(--ec-z-popover)',
                                            boxSizing: 'border-box',
                                            pointerEvents: 'auto',
                                        }}
                                        onClick={e => e.stopPropagation()}
                                    >
                                        <video
                                            ref={videoRef}
                                            style={{
                                                width: '100%',
                                                height: '100%',
                                                display: 'block',
                                                objectFit: 'contain',
                                            }}
                                            controls
                                            autoPlay
                                            playsInline
                                            preload="metadata"
                                            controlsList="nodownload"
                                            onError={handleVideoError}
                                            onLoadedMetadata={updateVideoFrame}
                                            onClick={e => e.stopPropagation()}
                                        >
                                            <source src={src} type="video/mp4" />
                                            <source src={src} type="video/webm" />
                                            <source src={src} type="video/quicktime" />
                                            {gLang('videoPlayer.unsupportedBrowser')}
                                        </video>
                                    </div>
                                )}
                            </div>
                        )}
                    </>,
                    document.body
                )}
        </div>
    );
};

export default VideoPlayerComponent;
