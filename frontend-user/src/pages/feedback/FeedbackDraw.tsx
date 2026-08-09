import { useEffect, useMemo, useRef, useState } from 'react';
import { App, Button, Card, Empty, Grid, Skeleton, Space, Tag, Typography, theme } from 'antd';
import { GiftOutlined, ShareAltOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { PageHeader, PageShell } from '@common/components/PageLayout';
import type { Product, SpinLotteryReward } from '@ecuc/shared/types/item.types';
import ProductGrid from '../shop/components/ProductGrid';
import ProductCard from '../shop/components/ProductCard';
import SafeImage from '../shop/components/SafeImage';
import defaultImage from '../shop/default-product.png';
import { useAuth } from '@common/contexts/AuthContext';
import usePageTitle from '@common/hooks/usePageTitle';
import { useTheme } from '@common/contexts/ThemeContext';
import { ResponsiveModal } from '@common/components/Overlay';

const { Text } = Typography;

const getProductJson = (product: Product) => {
    try {
        const parsed = JSON.parse(product.json || '[]');
        return Array.isArray(parsed) ? parsed[0] : parsed;
    } catch {
        return {};
    }
};

const getProductImage = (product: Product) => {
    const json = getProductJson(product);
    if (json?.category && json?.idItem) {
        return `/merchandise/${json.category}.${json.idItem}.png`;
    }
    return defaultImage;
};

const getRewardImage = (reward: SpinLotteryReward) => {
    if (reward.category && reward.idItem) {
        return `/merchandise/${reward.category}.${reward.idItem}.png`;
    }
    return defaultImage;
};

export default function FeedbackDraw() {
    usePageTitle();
    const { message: messageApi } = App.useApp();
    const { user } = useAuth();
    const { getThemeColor } = useTheme();
    const screens = Grid.useBreakpoint();
    const { token } = theme.useToken();
    const [products, setProducts] = useState<Product[]>([]);
    const [seedBalance, setSeedBalance] = useState(0);
    const [loading, setLoading] = useState(true);
    const [showSkeleton, setShowSkeleton] = useState(true);
    const loadingStartRef = useRef(Date.now());
    const [drawing, setDrawing] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [drawReward, setDrawReward] = useState<SpinLotteryReward | null>(null);
    const [sharing, setSharing] = useState(false);

    const loadData = () => {
        if (!user?.openid) {
            setProducts([]);
            setSeedBalance(0);
            setLoading(false);
            return;
        }

        setLoading(true);
        Promise.all([
            fetchData({
                url: '/feedback/experience',
                method: 'GET',
                data: {},
                setData: (data: any) => setSeedBalance(Number(data?.experience || 0)),
            }),
            fetchData({
                url: '/item/feedback-draw/search',
                method: 'GET',
                data: {},
                setData: (data: any) => setProducts(data?.data ?? []),
            }),
        ]).finally(() => setLoading(false));
    };

    const reloadSelectedProduct = (id: number) =>
        fetchData({
            url: `/item/feedback-draw/searchById?id=${id}`,
            method: 'GET',
            data: {},
            setData: (data: any) => {
                if (data?.data) {
                    setSelectedProduct(data.data);
                }
            },
        }).catch(() => undefined);

    useEffect(() => {
        loadingStartRef.current = Date.now();
        loadData();
    }, [user?.openid]);

    useEffect(() => {
        if (!loading) {
            const elapsed = Date.now() - loadingStartRef.current;
            const remaining = Math.max(0, 200 - elapsed);
            if (remaining > 0) {
                const timer = setTimeout(() => setShowSkeleton(false), remaining);
                return () => clearTimeout(timer);
            }
            setShowSkeleton(false);
        } else {
            setShowSkeleton(true);
        }
    }, [loading]);

    useEffect(() => {
        setDrawReward(null);
        if (!selectedProduct) return;
        const id = Number((selectedProduct as any).id ?? (selectedProduct as any).ID);
        if (!Number.isFinite(id) || id <= 0) return;
        reloadSelectedProduct(id);
    }, [selectedProduct ? (selectedProduct as any).id : undefined]);

    const sortedProducts = useMemo(
        () => [...products].sort((a, b) => Number((b as any).id ?? 0) - Number((a as any).id ?? 0)),
        [products]
    );

    const rewards = selectedProduct?.extra_config?.spin_lottery?.rewards ?? [];
    const drawCost = Number(selectedProduct?.price ?? 0);
    const remainingChances = Number(selectedProduct?.spin_preview?.remaining_chances ?? 0);
    const canDraw =
        !!selectedProduct &&
        remainingChances > 0 &&
        seedBalance >= drawCost &&
        !drawing &&
        !sharing;

    const handleShare = async () => {
        if (!selectedProduct) return;
        const id = Number((selectedProduct as any).id ?? (selectedProduct as any).ID);
        if (!Number.isFinite(id) || id <= 0) return;

        setSharing(true);
        try {
            const shareUrl = `${window.location.origin}/feedback`;
            if (navigator.share) {
                await navigator.share({
                    title: gLang('feedback.draw.shareTitle'),
                    text: gLang('feedback.draw.shareText'),
                    url: shareUrl,
                });
            } else {
                await navigator.clipboard.writeText(shareUrl);
                messageApi.success(gLang('feedback.draw.shareCopied'));
            }

            await fetchData({
                url: `/item/feedback-draw/${id}/share`,
                method: 'POST',
                data: {},
                setData: (data: any) => {
                    const remaining = Number(data?.data?.remainingChances ?? 0);
                    messageApi.success(gLang('feedback.draw.shareSuccess', { count: remaining }));
                },
            });
            await reloadSelectedProduct(id);
            loadData();
        } finally {
            setSharing(false);
        }
    };

    const handleDraw = async () => {
        if (!selectedProduct) return;
        const id = Number((selectedProduct as any).id ?? (selectedProduct as any).ID);
        if (!Number.isFinite(id) || id <= 0) return;

        setDrawing(true);
        setDrawReward(null);
        try {
            await fetchData({
                url: `/item/feedback-draw/${id}/draw`,
                method: 'POST',
                data: {},
                setData: (data: any) => {
                    const payload = data?.data ?? data;
                    setDrawReward(payload?.reward ?? null);
                    setSeedBalance(Number(payload?.seedBalance ?? seedBalance));
                    messageApi.success(gLang('feedback.draw.success'));
                    if (payload?.remainingChances !== undefined) {
                        setSelectedProduct(current =>
                            current
                                ? {
                                      ...current,
                                      spin_preview: {
                                          ...(current.spin_preview as any),
                                          remaining_chances: Number(payload.remainingChances),
                                      } as any,
                                  }
                                : current
                        );
                    }
                    loadData();
                },
            });
        } finally {
            setDrawing(false);
        }
    };

    if (!user) {
        return (
            <PageShell variant="standard">
                <Card>
                    <Empty description={gLang('feedback.draw.loginRequired')}>
                        <Button
                            type="primary"
                            onClick={() => {
                                window.location.href =
                                    '/login?return_to=' + encodeURIComponent(window.location.href);
                            }}
                        >
                            {gLang('feedback.loginNow')}
                        </Button>
                    </Empty>
                </Card>
            </PageShell>
        );
    }

    return (
        <PageShell variant="standard">
            <PageHeader
                variant="section"
                title={gLang('feedback.draw.title')}
                description={gLang('feedback.draw.subtitle')}
                back={{ to: '/feedback', label: gLang('feedback.title') }}
            />
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
                <Space wrap>
                    <Tag
                        color="gold"
                        style={{ padding: '4px 10px', fontSize: 'var(--ec-font-sm)' }}
                    >
                        {gLang('feedback.seedBalanceLabel')}: {seedBalance}
                    </Tag>
                    <Tag
                        color="purple"
                        style={{ padding: '4px 10px', fontSize: 'var(--ec-font-sm)' }}
                    >
                        {gLang('feedback.draw.currencyHint')}
                    </Tag>
                </Space>

                {showSkeleton ? (
                    <Skeleton active paragraph={{ rows: 8 }} />
                ) : sortedProducts.length === 0 ? (
                    <Card
                        style={{
                            borderRadius: 8,
                            background: getThemeColor({ light: '#ffffff', dark: '#1a1a1a' }),
                        }}
                    >
                        <Empty description={gLang('feedback.draw.empty')} />
                    </Card>
                ) : (
                    <ProductGrid
                        products={sortedProducts as any}
                        screens={screens}
                        renderItem={product => (
                            <ProductCard
                                key={(product as any).id}
                                product={product as any}
                                itemImage={getProductImage(product as Product)}
                                screens={screens}
                                onClick={() => setSelectedProduct(product as Product)}
                                gLang={gLang}
                                userInfo={null}
                                messageApi={messageApi}
                                itemIdText={`${gLang('feedback.draw.seedCost')}: ${Number(product.price ?? 0)} | ${gLang('feedback.draw.remainingChances')}: ${Number(product.spin_preview?.remaining_chances ?? 0)}`}
                            />
                        )}
                    />
                )}
            </Space>

            <ResponsiveModal
                size="standard"
                title={selectedProduct?.title ?? gLang('feedback.draw.title')}
                open={!!selectedProduct}
                onCancel={() => setSelectedProduct(null)}
                footer={[
                    <Button
                        key="share"
                        icon={<ShareAltOutlined />}
                        loading={sharing}
                        disabled={drawing || sharing}
                        onClick={handleShare}
                    >
                        {gLang('feedback.draw.shareForChance')}
                    </Button>,
                    <Button
                        key="draw"
                        type="primary"
                        icon={<ThunderboltOutlined />}
                        loading={drawing}
                        disabled={!canDraw}
                        onClick={handleDraw}
                    >
                        {remainingChances <= 0
                            ? gLang('feedback.draw.noChances')
                            : seedBalance >= drawCost
                              ? gLang('feedback.draw.payAndDraw')
                              : gLang('feedback.draw.insufficientSeeds')}
                    </Button>,
                ]}
            >
                {selectedProduct && (
                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                        <Space align="start" size="middle">
                            <SafeImage
                                src={getProductImage(selectedProduct)}
                                alt={selectedProduct.title}
                                fallback={defaultImage}
                                style={{
                                    width: 96,
                                    height: 96,
                                    objectFit: 'contain',
                                    borderRadius: 8,
                                    background: getThemeColor({
                                        light: '#f5f7fb',
                                        dark: '#111827',
                                    }),
                                }}
                            />
                            <div style={{ flex: 1 }}>
                                <Text type="secondary">{selectedProduct.detail}</Text>
                                <div style={{ marginTop: 12 }}>
                                    <Tag color="gold">
                                        {gLang('feedback.draw.seedCost')}: {drawCost}
                                    </Tag>
                                    <Tag color={seedBalance >= drawCost ? 'green' : 'red'}>
                                        {gLang('feedback.seedBalanceLabel')}: {seedBalance}
                                    </Tag>
                                    <Tag color={remainingChances > 0 ? 'purple' : 'default'}>
                                        {gLang('feedback.draw.remainingChances')}:{' '}
                                        {remainingChances}
                                    </Tag>
                                </div>
                            </div>
                        </Space>

                        <div>
                            <Text strong>{gLang('feedback.draw.rewardPool')}</Text>
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: screens.xs
                                        ? '1fr'
                                        : 'repeat(2, minmax(0, 1fr))',
                                    gap: 10,
                                    marginTop: 10,
                                }}
                            >
                                {rewards.map(reward => (
                                    <Card
                                        key={reward.id}
                                        size="small"
                                        style={{
                                            borderRadius: 8,
                                            background: getThemeColor({
                                                light: '#ffffff',
                                                dark: '#1a1a1a',
                                            }),
                                            borderColor: getThemeColor({
                                                light: token.colorBorderSecondary,
                                                dark: '#303030',
                                            }),
                                        }}
                                    >
                                        <Space>
                                            <SafeImage
                                                src={getRewardImage(reward)}
                                                alt={reward.label}
                                                fallback={defaultImage}
                                                style={{
                                                    width: 44,
                                                    height: 44,
                                                    objectFit: 'contain',
                                                    borderRadius: 6,
                                                    background: getThemeColor({
                                                        light: '#f5f7fb',
                                                        dark: '#111827',
                                                    }),
                                                }}
                                            />
                                            <Space direction="vertical" size={0}>
                                                <Text strong>{reward.label}</Text>
                                                <Text type="secondary">
                                                    {gLang('feedback.draw.rewardWeight')}:{' '}
                                                    {reward.probability}
                                                </Text>
                                            </Space>
                                        </Space>
                                    </Card>
                                ))}
                            </div>
                        </div>

                        {drawReward && (
                            <Card
                                style={{
                                    borderRadius: 8,
                                    borderColor: token.colorSuccessBorder,
                                    background: getThemeColor({
                                        light: '#ffffff',
                                        dark: '#132018',
                                    }),
                                }}
                            >
                                <Space>
                                    <GiftOutlined
                                        style={{
                                            color: token.colorSuccess,
                                            fontSize: 'var(--ec-font-xl)',
                                        }}
                                    />
                                    <Text strong>
                                        {gLang('feedback.draw.rewardResult', {
                                            reward: drawReward.label,
                                        })}
                                    </Text>
                                </Space>
                            </Card>
                        )}
                    </Space>
                )}
            </ResponsiveModal>
        </PageShell>
    );
}
