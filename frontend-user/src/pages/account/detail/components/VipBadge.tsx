// VIP 等级徽章：将 VIP 等级渲染为像素徽章图片，无对应图标的等级回退为文本

import React from 'react';
import { ltransVip } from '@common/languageTrans';

// VIP 等级 -> 徽章图片资源（vip1~vip4 各档徽章；与 QQ-RL-BOT 资源一致）
// width/height 为图片原始分辨率，仅用于保持等比缩放
// 注意：普通用户（level 0）的游戏内徽章为浅色文字图，在浅色主题白底上不可见，
// 故 level 0 不使用徽章、回退为「普通用户」文本
const VIP_BADGES: Record<number, { src: string; width: number; height: number }> = {
    1: { src: '/image/vip/vip1.png', width: 61, height: 23 },
    2: { src: '/image/vip/vip2.png', width: 61, height: 23 },
    3: { src: '/image/vip/vip3.png', width: 50, height: 22 },
    4: { src: '/image/vip/vip4.png', width: 50, height: 22 },
};

interface VipBadgeProps {
    /** VIP 等级（1~4=各档徽章；0 普通 / 888 加载中 / 999 冻结等回退为文本） */
    level?: number;
    /** 徽章展示高度（像素），按原始宽高比等比缩放，默认 20 */
    height?: number;
}

const VipBadge: React.FC<VipBadgeProps> = ({ level, height = 20 }) => {
    const badge = level != null ? VIP_BADGES[level] : undefined;

    // 无对应徽章图标的等级（加载中 888 / 冻结 999 / 越界）回退为文本
    if (level == null || !badge) {
        return <>{ltransVip(level ?? 0)}</>;
    }

    const width = Math.round((badge.width / badge.height) * height);
    return (
        <img
            src={badge.src}
            alt={ltransVip(level)}
            width={width}
            height={height}
            style={{ verticalAlign: 'middle', imageRendering: 'pixelated' }}
        />
    );
};

export default VipBadge;
