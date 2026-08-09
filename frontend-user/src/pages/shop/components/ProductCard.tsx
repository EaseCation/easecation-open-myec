import React, { useState } from 'react';
import { Card, Typography, theme, Tag } from 'antd';
import { FireOutlined } from '@ant-design/icons';
import SafeImage from './SafeImage';
import type { Product } from '@ecuc/shared/types/item.types';
import { MediaStatus } from '@ecuc/shared/types/media.types';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';

interface ProductCardProps {
    product: Product;
    itemImage: string;
    isDarkMode?: boolean;
    screens: any;
    onClick: () => void;
    gLang: (key: string, params?: { [key: string]: string | number }) => string;
    userInfo: any;
    messageApi: any;
    actions?: React.ReactNode;
    itemIdText?: string;
    fixedHeight?: number;
}

const { Text } = Typography;

const ProductCard: React.FC<ProductCardProps> = ({
    product,
    itemImage,
    screens,
    onClick,
    gLang,
    userInfo,
    messageApi,
    actions,
    itemIdText,
    fixedHeight,
}) => {
    const { token } = theme.useToken();
    const { getThemeColor, customTheme, isCustomThemeActive } = useTheme();
    // Ant Design 的 xs 断点从 0px 起；以 sm 是否命中判断手机布局。
    const isMobile = !screens?.sm;
    const isSm = !!screens?.sm && !screens?.md;
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBlackOrangeActive = isCustomThemeActive && customTheme === 'blackOrange';
    const [isHover, setIsHover] = useState(false);
    const cardBackground = getThemeColor({
        light: 'rgba(255, 255, 255, 0.94)',
        dark: 'rgba(28, 28, 28, 0.94)',
        custom: { blackOrange: palette.surface },
    });
    const cardBorder = getThemeColor({
        light: 'rgba(15, 23, 42, 0.06)',
        dark: 'rgba(255, 255, 255, 0.08)',
        custom: { blackOrange: 'rgba(255, 140, 26, 0.12)' },
    });
    const cardHoverBorder = isBlackOrangeActive ? palette.accent : 'rgba(59, 130, 246, 0.28)';
    const cardShadow = isBlackOrangeActive
        ? '0 18px 38px rgba(255, 140, 26, 0.16)'
        : '0 14px 34px rgba(15, 23, 42, 0.08)';
    const titleColor = getThemeColor({
        light: token.colorText,
        dark: token.colorText,
        custom: { blackOrange: palette.textPrimary },
    });
    const descriptionColor = getThemeColor({
        light: token.colorTextSecondary,
        dark: 'rgba(255, 255, 255, 0.65)',
        custom: { blackOrange: palette.textSecondary },
    });
    const metaColor = getThemeColor({
        light: token.colorTextQuaternary,
        dark: 'rgba(255, 255, 255, 0.45)',
        custom: { blackOrange: palette.textMuted },
    });
    const priceColor = getThemeColor({
        light: token.colorSuccessText,
        dark: token.colorSuccessText,
        custom: { blackOrange: palette.accent },
    });
    const salesColor = getThemeColor({
        light: token.colorTextTertiary,
        dark: 'rgba(255, 255, 255, 0.6)',
        custom: { blackOrange: palette.textSecondary },
    });
    const salesIconColor = getThemeColor({
        light: token.colorTextQuaternary,
        dark: 'rgba(255, 255, 255, 0.45)',
        custom: { blackOrange: palette.accent },
    });
    const imageBackground = getThemeColor({
        light: '#f5f7fb',
        dark: 'rgba(255, 255, 255, 0.04)',
        custom: { blackOrange: palette.surfaceAlt },
    });
    const pricingPreview = product.pricing_preview;
    const basePrice = Number(pricingPreview?.base_price ?? product.price ?? 0);
    const currentPrice = Number(product.price ?? 0);
    // 惊喜价且当前价低于原价时展示划线原价
    const showOriginalPrice =
        pricingPreview?.mode === 'market' && basePrice > 0 && currentPrice < basePrice;
    const discountRate = showOriginalPrice
        ? `${((currentPrice / basePrice) * 10).toFixed(1)}${gLang('shop.discountSuffix')}`
        : null;
    const promoBadgeText =
        pricingPreview?.mode === 'market'
            ? (discountRate ?? gLang('shop.surprisePriceTag'))
            : pricingPreview?.mode === 'discriminatory'
              ? gLang('shop.exclusivePriceTag')
              : null;
    const promoBadgeColor =
        pricingPreview?.mode === 'market'
            ? 'linear-gradient(135deg, #ff7a18 0%, #ff3d54 100%)'
            : 'linear-gradient(135deg, #f7d774 0%, #d99100 100%)';

    // 商品模式标签（VIP / 抽奖 / 抽卡），统一放在标题上方的标签行
    const hasModeTags = product.is_vip === 1 || !!product.extra_config?.product_mode;
    const isFixedHeight = fixedHeight !== undefined;

    return (
        <Card
            key={(product as any).id}
            hoverable
            onMouseEnter={() => setIsHover(true)}
            onMouseLeave={() => setIsHover(false)}
            onClick={() => {
                if (product.is_vip === 1 && userInfo?.status !== MediaStatus.ExcellentCreator) {
                    messageApi.warning(gLang('shop.VIPWarning'));
                    return;
                }
                onClick();
            }}
            styles={{
                body: {
                    padding: isMobile || isSm ? 12 : 14,
                    minHeight: fixedHeight ?? (isMobile ? 118 : 148),
                    height: fixedHeight ? '100%' : undefined,
                    boxSizing: 'border-box',
                    display: 'flex',
                    flexDirection: 'row',
                    gap: 10,
                    cursor: 'pointer',
                    borderRadius: 'var(--ec-radius-lg)',
                    overflow: 'hidden',
                    background: cardBackground,
                },
            }}
            style={{
                transition:
                    'border-color var(--motion-duration-fast) var(--motion-ease-standard), box-shadow var(--motion-duration-fast) var(--motion-ease-standard), transform var(--motion-duration-fast) var(--motion-ease-standard)',
                position: 'relative',
                border: `1px solid ${cardBorder}`,
                borderColor: isHover ? cardHoverBorder : cardBorder,
                borderRadius: 'var(--ec-radius-lg)',
                width: '100%',
                height: fixedHeight,
                boxShadow: isHover ? cardShadow : '0 6px 22px rgba(15, 23, 42, 0.05)',
                transform: isHover ? 'translateY(-4px)' : undefined,
                zIndex: isHover ? 'var(--ec-z-raised)' : 'var(--ec-z-base)',
                background: cardBackground,
            }}
        >
            {/* hover 扫光：提升花哨感但不干扰内容 */}
            <div
                style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 'var(--ec-radius-lg)',
                    background: isHover
                        ? 'linear-gradient(135deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 36%, rgba(255,255,255,0.1) 100%)'
                        : 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 36%, rgba(255,255,255,0.04) 100%)',
                    pointerEvents: 'none',
                    opacity: isHover ? 1 : 0.72,
                    transition: 'opacity var(--motion-duration-fast) var(--motion-ease-standard)',
                }}
            />
            {/* 自定义操作区域（可选） */}
            {actions && (
                <div
                    style={{
                        position: 'absolute',
                        top: 6,
                        right: 6,
                        zIndex: 'var(--ec-z-front)',
                        display: 'flex',
                        gap: 6,
                    }}
                    onClick={e => {
                        e.stopPropagation();
                    }}
                >
                    {actions}
                </div>
            )}

            {/* 商品图（促销角标统一固定在图片左上角，不旋转） */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
                <SafeImage
                    src={itemImage}
                    alt={product.title}
                    style={{
                        width: isMobile ? 76 : isSm ? 76 : 84,
                        height: isMobile ? 76 : isSm ? 76 : 84,
                        objectFit: 'contain',
                        borderRadius: 'var(--ec-radius-lg)',
                        background: imageBackground,
                        transform: isHover ? 'scale(1.05)' : 'scale(1)',
                        transition:
                            'transform var(--motion-duration-fast) var(--motion-ease-standard)',
                    }}
                />
                {promoBadgeText && (
                    <div
                        style={{
                            position: 'absolute',
                            top: -6,
                            left: -6,
                            padding: isMobile ? '3px 8px' : '4px 10px',
                            borderRadius: 'var(--ec-radius-pill)',
                            background: promoBadgeColor,
                            color: '#fff',
                            fontSize: isMobile ? 10 : 11,
                            fontWeight: 700,
                            lineHeight: 1.1,
                            boxShadow: '0 8px 18px rgba(255, 92, 61, 0.28)',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {promoBadgeText}
                    </div>
                )}
            </div>

            {/* 信息区：标签 → 标题 → 描述 → 底部价格/销量，全部在文档流内排布 */}
            <div
                style={{
                    flex: 1,
                    minWidth: 0,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                }}
            >
                {hasModeTags && (
                    <div
                        style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 6,
                            marginBottom: 6,
                        }}
                    >
                        {product.is_vip === 1 && (
                            <Tag color="warning" style={{ margin: 0 }}>
                                {isMobile
                                    ? gLang('shop.executiveLimitShort')
                                    : gLang('shop.executiveLimit')}
                            </Tag>
                        )}
                        {product.extra_config?.product_mode === 'lottery' && (
                            <Tag color="processing" style={{ margin: 0 }}>
                                {gLang('shop.lotteryTag')}
                            </Tag>
                        )}
                        {product.extra_config?.product_mode === 'spin_lottery' && (
                            <Tag color="purple" style={{ margin: 0 }}>
                                {gLang('shop.spinLotteryTag')}
                            </Tag>
                        )}
                    </div>
                )}
                <h4
                    style={{
                        margin: 0,
                        fontSize: isMobile ? 14 : 15,
                        lineHeight: '1.3',
                        fontWeight: 600,
                        color: titleColor,
                        display: '-webkit-box',
                        WebkitBoxOrient: 'vertical',
                        WebkitLineClamp: isFixedHeight || !isMobile ? 1 : 2,
                        overflow: 'hidden',
                    }}
                >
                    {product.title}
                </h4>
                <Text
                    style={{
                        marginTop: 4,
                        fontSize: 'var(--ec-font-xs)',
                        color: descriptionColor,
                        display: '-webkit-box',
                        WebkitBoxOrient: 'vertical',
                        WebkitLineClamp: isMobile ? 1 : 2,
                        overflow: 'hidden',
                        lineHeight: '1.5',
                    }}
                >
                    {product.detail}
                </Text>
                {itemIdText && (
                    <Text
                        style={{
                            marginTop: 4,
                            fontSize: 'var(--ec-font-xs)',
                            color: metaColor,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                        }}
                    >
                        {itemIdText}
                    </Text>
                )}
                {/* 底部信息行：价格居左（惊喜价附划线原价），销量居右 */}
                <div
                    style={{
                        marginTop: 'auto',
                        paddingTop: 8,
                        display: 'flex',
                        alignItems: 'flex-end',
                        justifyContent: 'space-between',
                        gap: 8,
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'baseline',
                            gap: 6,
                            minWidth: 0,
                        }}
                    >
                        <Text
                            style={{
                                color: priceColor,
                                fontWeight: 700,
                                fontSize: isMobile ? 18 : 20,
                                lineHeight: 1.1,
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {currentPrice}
                        </Text>
                        {showOriginalPrice && (
                            <Text
                                delete
                                style={{
                                    color: metaColor,
                                    fontSize: 'var(--ec-font-xs)',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                {basePrice}
                            </Text>
                        )}
                    </div>
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            color: salesColor,
                            fontSize: 'var(--ec-font-xs)',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                        }}
                    >
                        <FireOutlined
                            style={{ fontSize: 'var(--ec-font-xs)', color: salesIconColor }}
                        />
                        <span>{gLang('shop.soldCountLabel', { count: product.sales })}</span>
                    </div>
                </div>
            </div>
        </Card>
    );
};

export default ProductCard;
