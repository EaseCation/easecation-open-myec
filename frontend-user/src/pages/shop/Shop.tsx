import { useEffect, useMemo, useRef, useState } from 'react';
import { App, Alert, Button, Empty, Grid, Result, Space, Tag, Typography, theme } from 'antd';
import { ArrowRightOutlined, RightOutlined } from '@ant-design/icons';
import ProductModal from './components/ProductModal';
import PurchaseLogsModal from './components/PurchaseLogsModal';
import { CATEGORY_NAME_MAP } from '@ecuc/shared/constants/shop.constants';
import type { Product } from '@ecuc/shared/types/item.types';
import { MEDIA_STATUS_MAP } from '@ecuc/shared/constants/media.constants';
import { fetchData } from '@common/axiosConfig';
// search handled inside ProductToolbar
import { MediaUser, MediaStatus } from '@ecuc/shared/types/media.types';
import { gLang } from '@common/language';
import { parseProductJSON, getUniqueCategories } from './shopUtils';
import ProductCard from './components/ProductCard';
import ProductToolbar from './components/ProductToolbar';
import SafeImage from './components/SafeImage';
import { PageHeader, PageShell } from '@common/components/PageLayout';
import defaultImage from './default-product.png';
import usePageTitle from '@common/hooks/usePageTitle';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';

// removed icon imports; toolbar handles icons internally
import { MEDIA_SHOP_MAINTENANCE } from '@ecuc/shared/constants/shop.constants';
import { useAuth } from '@common/contexts/AuthContext';
import { buildEnterMotionStyle } from '@common/utils/motion';

const { useBreakpoint } = Grid;
const { Paragraph, Title } = Typography;

type ShopSection = {
    key: string;
    title: string;
    subtitle: string;
    products: Product[];
    desktopInitialCount: number;
};

const SPIN_TAB_KEY = '__spin_lottery__';

const CATEGORY_COLORS = [
    'magenta',
    'red',
    'volcano',
    'orange',
    'gold',
    'lime',
    'green',
    'cyan',
    'blue',
    'geekblue',
    'purple',
];

export default function Shop() {
    usePageTitle(); // 使用页面标题管理Hook

    const { message: messageApi } = App.useApp();
    const { token } = theme.useToken();
    const screens = useBreakpoint();
    const isMobile = !screens.sm;
    const isTablet = !!screens.sm && !screens.lg;
    const isDesktopWide = !!screens.xl;
    const [userInfo, setUserInfo] = useState<MediaUser | null>(null);
    const [purchaseVisible, setPurchaseVisible] = useState(false);
    const [sortKey, setSortKey] = useState<
        'default' | 'priceAsc' | 'priceDesc' | 'salesAsc' | 'salesDesc' | 'timeAsc'
    >('default');
    const [searchValue, setSearchValue] = useState('');
    const [allProducts, setAllProducts] = useState<Product[]>([]);
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [activeCategory, setActiveCategory] = useState<string>('all');
    const [productsLoading, setProductsLoading] = useState(true);
    const [visibleCounts, setVisibleCounts] = useState<Record<string, number>>({});
    const [mobileExpandedSections, setMobileExpandedSections] = useState<Record<string, boolean>>(
        {}
    );
    const catalogRef = useRef<HTMLDivElement | null>(null);

    // 购买记录里显示商品名所需映射（兼容后端返回 id/ID、字符串数字等差异）
    const idToTitle = useMemo(() => {
        const map = new Map<number, string>();
        for (const product of allProducts) {
            const rawId = (product as any).id ?? (product as any).ID;
            const pid = typeof rawId === 'string' ? Number(rawId) : rawId;
            if (typeof pid === 'number' && Number.isFinite(pid)) {
                map.set(pid, product.title);
            }
        }
        return map;
    }, [allProducts]);

    const { getThemeColor, customTheme, isCustomThemeActive } = useTheme();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBlackOrangeActive = isCustomThemeActive && customTheme === 'blackOrange';
    const emptyColor = getThemeColor({
        light: 'rgba(0, 0, 0, 0.45)',
        dark: 'rgba(255, 255, 255, 0.55)',
        custom: { blackOrange: palette.textSecondary },
    });
    const pageTitleColor = getThemeColor({
        light: '#1d1d1f',
        dark: '#f5f5f7',
        custom: { blackOrange: palette.textPrimary },
    });
    const pageSubtitleColor = getThemeColor({
        light: '#6e6e73',
        dark: 'rgba(255, 255, 255, 0.7)',
        custom: { blackOrange: palette.textSecondary },
    });
    // 分区卡片跟随 surface 标准：实色底 + 细边框，不再使用毛玻璃
    const sectionSurface = getThemeColor({
        light: '#ffffff',
        dark: '#1f1f1f',
        custom: { blackOrange: 'rgba(35, 24, 14, 0.92)' },
    });
    const sectionBorder = getThemeColor({
        light: '#f0f0f0',
        dark: '#303030',
        custom: { blackOrange: 'rgba(255, 140, 26, 0.16)' },
    });
    const sectionShadow = isBlackOrangeActive
        ? '0 8px 24px rgba(255, 140, 26, 0.1)'
        : '0 2px 8px rgba(15, 23, 42, 0.04)';
    const heroGradient = getThemeColor({
        light: 'linear-gradient(135deg, #0f172a 0%, #1d4ed8 52%, #60a5fa 100%)',
        dark: 'linear-gradient(135deg, #15171d 0%, #1b3d7a 55%, #3c78f0 100%)',
        custom: { blackOrange: 'linear-gradient(135deg, #1a120b 0%, #6f3400 55%, #ff8c1a 100%)' },
    });
    const heroSecondaryText = getThemeColor({
        light: 'rgba(255, 255, 255, 0.78)',
        dark: 'rgba(255, 255, 255, 0.74)',
        custom: { blackOrange: 'rgba(255, 244, 229, 0.8)' },
    });
    const heroPillBackground = getThemeColor({
        light: 'rgba(255, 255, 255, 0.14)',
        dark: 'rgba(255, 255, 255, 0.12)',
        custom: { blackOrange: 'rgba(255, 255, 255, 0.12)' },
    });
    const heroButtonBackground = getThemeColor({
        light: '#ffffff',
        dark: '#f5f5f7',
        custom: { blackOrange: '#fff3e5' },
    });
    const heroButtonColor = getThemeColor({
        light: '#0f172a',
        dark: '#111111',
        custom: { blackOrange: '#8a4200' },
    });
    const { user } = useAuth();
    const isAdminUser = !!user?.permission?.some(
        p => p === 'authorize.super' || p === 'authorize.normal'
    );

    useEffect(() => {
        setProductsLoading(true);
        Promise.all([
            fetchData({
                url: `/media/info`,
                method: 'GET',
                setData: values => {
                    setUserInfo(values.result);
                },
                data: {},
            }),
            fetchData({
                url: `/item/search`,
                method: 'GET',
                setData: values => {
                    setAllProducts(values.data);
                },
                data: {},
            }),
        ])
            .catch(() => {
                messageApi.error(gLang('shop.fetchFail'));
            })
            .finally(() => {
                setProductsLoading(false);
            });
    }, [messageApi]);

    const handleInfo = () => {
        fetchData({
            url: `/media/info`,
            method: 'GET',
            setData: values => {
                setUserInfo(values.result);
            },
            data: {},
        });
    };

    const handleSearch = () => {
        setProductsLoading(true);
        fetchData({
            url: `/item/search?keyword=${searchValue}`,
            method: 'GET',
            setData: values => {
                setAllProducts(values.data);
            },
            data: {},
        })
            .catch(() => {
                messageApi.error(gLang('shop.searchFail'));
            })
            .finally(() => {
                setProductsLoading(false);
            });
    };

    // 购买记录搬到独立弹窗组件内部加载

    const getTitleById = (id: number) => {
        const key = Number(id);
        if (Number.isFinite(key)) {
            const title = idToTitle.get(key);
            if (title) return title;
        }
        return `#${id}`;
    };

    // 根据当前分类和搜索条件筛选商品
    const filteredProducts = useMemo(() => {
        if (activeCategory === 'all') {
            return allProducts;
        }
        if (activeCategory === SPIN_TAB_KEY) {
            return allProducts.filter(
                product => product.extra_config?.product_mode === 'spin_lottery'
            );
        }
        return allProducts.filter(product => {
            const { category } = parseProductJSON(product);
            return category === activeCategory;
        });
    }, [allProducts, activeCategory]);

    // 排序后的商品
    const sortedProducts = useMemo(() => {
        const list = [...filteredProducts];
        switch (sortKey) {
            case 'timeAsc':
                return list.sort((a, b) => (a as any).id - (b as any).id);
            case 'priceAsc':
                return list.sort((a, b) => a.price - b.price);
            case 'priceDesc':
                return list.sort((a, b) => b.price - a.price);
            case 'salesAsc':
                return list.sort((a, b) => a.sales - b.sales);
            case 'salesDesc':
                return list.sort((a, b) => b.sales - a.sales);
            case 'default':
            default:
                return list;
        }
    }, [filteredProducts, sortKey]);

    // 保留分类色彩，便于快速区分商品类型。
    const productCategories = useMemo(() => {
        const categories = getUniqueCategories(allProducts);

        return categories.map((category, index) => ({
            name: category,
            color: CATEGORY_COLORS[index % CATEGORY_COLORS.length] ?? 'blue',
        }));
    }, [allProducts]);

    const getCategoryLabel = (categoryName: string) => {
        if (categoryName === SPIN_TAB_KEY) {
            return gLang('shop.spinLotteryTag');
        }
        const translationKey = `shop.category.${categoryName}`;
        const translated = gLang(translationKey);
        return translated === translationKey
            ? (CATEGORY_NAME_MAP.get(categoryName) ?? categoryName)
            : translated;
    };

    const tabItems = useMemo(
        () => [
            { key: 'all', label: gLang('shop.all') },
            {
                key: SPIN_TAB_KEY,
                label: (
                    <Tag color="purple" style={{ margin: 0 }}>
                        {gLang('shop.spinLotteryTag')}
                    </Tag>
                ),
            },
            ...productCategories.map(category => {
                return {
                    key: category.name,
                    label: (
                        <Tag color={category.color} style={{ margin: 0 }}>
                            {getCategoryLabel(category.name)}
                        </Tag>
                    ),
                };
            }),
        ],
        [productCategories]
    );

    const getImageUrl = (category: string, itemId: string): string => {
        const combinedKey = `${category}.${itemId}`;
        return `/merchandise/${combinedKey}.png`;
    };

    const productCards = useMemo(
        () =>
            sortedProducts.map(product => {
                const { category, itemId } = parseProductJSON(product);
                return {
                    product,
                    category,
                    itemImage: (product as any).imageUrl ?? getImageUrl(category, itemId),
                };
            }),
        [sortedProducts]
    );

    const heroProducts = useMemo(() => {
        const featuredCards = productCards.filter(
            item => item.product.extra_config?.homepage_featured
        );
        const scoreCard = (item: (typeof productCards)[number]) =>
            Number(item.product.sales ?? 0) +
            (item.product.extra_config?.product_mode === 'lottery' ? 60 : 0) +
            (item.product.extra_config?.product_mode === 'spin_lottery' ? 70 : 0) +
            (item.product.pricing_preview?.mode === 'market' ? 40 : 0) +
            (item.product.pricing_preview?.mode === 'discriminatory' ? 25 : 0) +
            (item.product.is_vip === 1 ? 15 : 0);
        const sortByScore = (
            left: (typeof productCards)[number],
            right: (typeof productCards)[number]
        ) => {
            const leftScore = scoreCard(left);
            const rightScore = scoreCard(right);
            return rightScore - leftScore;
        };
        const limit = isMobile ? 1 : 2;
        const prioritized = [...featuredCards].sort(sortByScore).slice(0, limit);
        if (prioritized.length >= limit) {
            return prioritized;
        }
        const prioritizedIds = new Set(prioritized.map(item => (item.product as any).id));
        const fallback = [...productCards]
            .filter(item => !prioritizedIds.has((item.product as any).id))
            .sort(sortByScore)
            .slice(0, limit - prioritized.length);
        return [...prioritized, ...fallback];
    }, [isMobile, productCards]);

    const heroProductIds = useMemo(
        () => new Set(heroProducts.map(item => (item.product as any).id)),
        [heroProducts]
    );

    const remainingCards = useMemo(
        () => productCards.filter(item => !heroProductIds.has((item.product as any).id)),
        [productCards, heroProductIds]
    );

    const homepageSections = useMemo<ShopSection[]>(() => {
        const featured = [...remainingCards]
            .sort((a, b) => Number(b.product.sales ?? 0) - Number(a.product.sales ?? 0))
            .slice(0, 8)
            .map(item => item.product);
        const deals = remainingCards
            .filter(item => item.product.pricing_preview?.mode === 'market')
            .slice(0, 8)
            .map(item => item.product);
        const latest = [...remainingCards]
            .sort((a, b) => Number((b.product as any).id ?? 0) - Number((a.product as any).id ?? 0))
            .slice(0, 8)
            .map(item => item.product);
        const exclusive = remainingCards
            .filter(item => item.product.pricing_preview?.mode === 'discriminatory')
            .slice(0, 8)
            .map(item => item.product);

        return [
            {
                key: 'featured',
                title: gLang('shop.sections.featured.title'),
                subtitle: gLang('shop.sections.featured.subtitle'),
                products: featured,
                desktopInitialCount: 4,
            },
            {
                key: 'deals',
                title: gLang('shop.sections.deals.title'),
                subtitle: gLang('shop.sections.deals.subtitle'),
                products: deals,
                desktopInitialCount: 4,
            },
            {
                key: 'latest',
                title: gLang('shop.sections.latest.title'),
                subtitle: gLang('shop.sections.latest.subtitle'),
                products: latest,
                desktopInitialCount: 4,
            },
            {
                key: 'exclusive',
                title: gLang('shop.sections.exclusive.title'),
                subtitle: gLang('shop.sections.exclusive.subtitle'),
                products: exclusive,
                desktopInitialCount: 4,
            },
            {
                key: 'all',
                title: gLang('shop.sections.all.title'),
                subtitle: gLang('shop.sections.all.subtitle'),
                products: sortedProducts,
                desktopInitialCount: 8,
            },
        ].filter(section => section.products.length > 0);
    }, [remainingCards, sortedProducts]);

    const displaySections = useMemo<ShopSection[]>(() => {
        if (searchValue.trim()) {
            return [
                {
                    key: 'search',
                    title: gLang('shop.sections.search.title'),
                    subtitle: gLang('shop.sections.search.subtitle'),
                    products: sortedProducts,
                    desktopInitialCount: 8,
                },
            ];
        }

        if (activeCategory !== 'all') {
            return [
                {
                    key: `category-${activeCategory}`,
                    title: gLang('shop.sections.category.title', {
                        name: getCategoryLabel(activeCategory),
                    }),
                    subtitle: gLang('shop.sections.category.subtitle'),
                    products: sortedProducts,
                    desktopInitialCount: 8,
                },
            ];
        }

        return homepageSections;
    }, [activeCategory, homepageSections, searchValue, sortedProducts]);

    const getSectionVisibleCount = (section: ShopSection) => {
        if (isMobile) {
            return section.products.length;
        }
        return visibleCounts[section.key] ?? section.desktopInitialCount;
    };

    const handleToggleSection = (section: ShopSection) => {
        setVisibleCounts(current => {
            const currentCount = current[section.key] ?? section.desktopInitialCount;
            const nextCount =
                currentCount >= section.products.length
                    ? section.desktopInitialCount
                    : Math.min(currentCount + 4, section.products.length);
            return {
                ...current,
                [section.key]: nextCount,
            };
        });
    };

    const handleToggleMobileSection = (sectionKey: string) => {
        setMobileExpandedSections(current => ({
            ...current,
            [sectionKey]: !current[sectionKey],
        }));
    };

    const getEmptyDescription = () => {
        if (searchValue) {
            return gLang('shop.noMatchFound');
        }
        if (activeCategory === 'all') {
            return gLang('shop.noProduct');
        }
        return gLang('shop.noProductInCategory');
    };

    const renderProduct = (product: Product, fixedHeight?: number) => {
        const productCard = productCards.find(item => item.product === product);
        if (!productCard) return null;

        return (
            <ProductCard
                key={(product as any).id}
                product={product}
                itemImage={productCard.itemImage}
                screens={screens}
                onClick={() =>
                    setSelectedProduct({
                        ...product,
                        imageUrl: productCard.itemImage,
                    } as any)
                }
                gLang={gLang}
                userInfo={userInfo}
                messageApi={messageApi}
                fixedHeight={fixedHeight}
            />
        );
    };

    const renderSection = (section: ShopSection, sectionIndex: number) => {
        const visibleProducts = section.products.slice(0, getSectionVisibleCount(section));
        const desktopExpanded = getSectionVisibleCount(section) >= section.products.length;
        const showToggle = !isMobile && section.products.length > section.desktopInitialCount;
        const canUseMobileCarousel = isMobile && !searchValue.trim() && activeCategory === 'all';
        const mobileExpanded = Boolean(mobileExpandedSections[section.key]);
        const useMobileCarousel = canUseMobileCarousel && !mobileExpanded;
        const showMobileToggle = canUseMobileCarousel && section.products.length > 1;
        const desktopColumns = isDesktopWide ? 4 : isTablet ? 2 : 3;

        return (
            <div
                key={section.key}
                style={buildEnterMotionStyle(sectionIndex + 2, {
                    staggerVar: 'var(--motion-stagger-relaxed)',
                })}
            >
                <div
                    style={{
                        background: sectionSurface,
                        border: `1px solid ${sectionBorder}`,
                        borderRadius: 16,
                        boxShadow: sectionShadow,
                        padding: isMobile ? 14 : isTablet ? 18 : 20,
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            gap: 12,
                            justifyContent: 'space-between',
                            alignItems: isMobile ? 'flex-start' : 'center',
                            flexDirection: isMobile ? 'column' : 'row',
                            marginBottom: isMobile ? 12 : 14,
                        }}
                    >
                        <div>
                            <Title
                                level={4}
                                style={{
                                    margin: 0,
                                    color: pageTitleColor,
                                    letterSpacing: '-0.02em',
                                }}
                            >
                                {section.title}
                            </Title>
                            <Paragraph
                                style={{
                                    margin: '4px 0 0',
                                    color: pageSubtitleColor,
                                    maxWidth: 560,
                                    fontSize: 'var(--ec-font-sm)',
                                }}
                            >
                                {section.subtitle}
                            </Paragraph>
                        </div>
                        {(showToggle || showMobileToggle) && (
                            <Button
                                type="text"
                                onClick={() =>
                                    isMobile
                                        ? handleToggleMobileSection(section.key)
                                        : handleToggleSection(section)
                                }
                                icon={
                                    isMobile ? (
                                        mobileExpanded ? undefined : (
                                            <ArrowRightOutlined />
                                        )
                                    ) : desktopExpanded ? undefined : (
                                        <ArrowRightOutlined />
                                    )
                                }
                                style={{
                                    color: token.colorPrimary,
                                    paddingInline: 0,
                                    fontWeight: 600,
                                }}
                            >
                                {isMobile
                                    ? mobileExpanded
                                        ? gLang('shop.showLess')
                                        : gLang('shop.viewAll')
                                    : desktopExpanded
                                      ? gLang('shop.showLess')
                                      : gLang('shop.viewAll')}
                            </Button>
                        )}
                    </div>

                    <div
                        style={
                            useMobileCarousel
                                ? {
                                      display: 'grid',
                                      gridAutoFlow: 'column',
                                      gridAutoColumns: 'minmax(78vw, 82vw)',
                                      gap: 12,
                                      overflowX: 'auto',
                                      paddingBottom: 8,
                                      scrollSnapType: 'x mandatory',
                                      msOverflowStyle: 'none',
                                      scrollbarWidth: 'none',
                                  }
                                : isMobile
                                  ? {
                                        display: 'grid',
                                        gridTemplateColumns: '1fr',
                                        gap: 12,
                                    }
                                  : {
                                        display: 'grid',
                                        gridTemplateColumns: `repeat(${desktopColumns}, minmax(0, 1fr))`,
                                        gap: isTablet ? 12 : 14,
                                    }
                        }
                        className={useMobileCarousel ? 'shop-horizontal-scroll' : undefined}
                    >
                        {visibleProducts.map(product => (
                            <div
                                key={(product as any).id}
                                style={useMobileCarousel ? { scrollSnapAlign: 'start' } : undefined}
                            >
                                {renderProduct(product, useMobileCarousel ? 132 : undefined)}
                            </div>
                        ))}
                    </div>

                    {showToggle && !desktopExpanded && (
                        <div style={{ marginTop: 14, display: 'flex', justifyContent: 'center' }}>
                            <Button
                                onClick={() => handleToggleSection(section)}
                                style={{
                                    borderRadius: 999,
                                    paddingInline: 18,
                                    borderColor: sectionBorder,
                                }}
                            >
                                {gLang('shop.loadMore')}
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    if (MEDIA_SHOP_MAINTENANCE && !isAdminUser) {
        return (
            <Space direction="vertical" style={{ width: '100%' }}>
                <PageHeader variant="center" title={gLang('shop.title')} />
                <Result
                    status="warning"
                    title={gLang('shop.maintenance.title')}
                    subTitle={gLang('shop.maintenance.subTitle')}
                />
            </Space>
        );
    }

    if (productsLoading) {
        return (
            <Space direction="vertical" style={{ width: '100%' }}>
                <div style={{ opacity: 0 }}>
                    <PageHeader variant="center" title={gLang('shop.title')} />
                </div>
            </Space>
        );
    }

    return (
        <PageShell variant="wide">
            <PageHeader variant="center" title={gLang('shop.title')} />
            <style>
                {`
                    .shop-horizontal-scroll::-webkit-scrollbar {
                        display: none;
                    }
                `}
            </style>
            <Space
                direction="vertical"
                size="middle"
                style={{ width: '100%', maxWidth: '100%', overflow: 'hidden' }}
            >
                <div style={buildEnterMotionStyle(0)}>
                    <div
                        style={{
                            background: heroGradient,
                            color: '#ffffff',
                            borderRadius: 16,
                            overflow: 'hidden',
                            position: 'relative',
                            boxShadow: isBlackOrangeActive
                                ? '0 16px 40px rgba(255, 140, 26, 0.16)'
                                : '0 16px 40px rgba(37, 99, 235, 0.14)',
                            padding: isMobile ? 16 : isTablet ? 18 : 20,
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: isMobile ? 14 : 16,
                                position: 'relative',
                                zIndex: 'var(--ec-z-raised)',
                            }}
                        >
                            {userInfo && (
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: isMobile ? 'column' : 'row',
                                        justifyContent: 'space-between',
                                        alignItems: isMobile ? 'flex-start' : 'flex-end',
                                        borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
                                        paddingBottom: isMobile ? 12 : 14,
                                        marginBottom: 0,
                                        gap: 12,
                                    }}
                                >
                                    <div
                                        style={{
                                            display: 'flex',
                                            flexDirection: isMobile ? 'column' : 'row',
                                            alignItems: isMobile ? 'flex-start' : 'center',
                                            gap: isMobile ? 12 : 20,
                                        }}
                                    >
                                        <div>
                                            <div
                                                style={{
                                                    color: heroSecondaryText,
                                                    fontSize: 'var(--ec-font-sm)',
                                                    marginBottom: 4,
                                                    fontWeight: 500,
                                                }}
                                            >
                                                {gLang('shop.EBalanceLabel')}
                                            </div>
                                            <div
                                                style={{
                                                    fontSize: isMobile ? 32 : 38,
                                                    fontWeight: 700,
                                                    lineHeight: 1,
                                                    letterSpacing: '-0.02em',
                                                    color: '#ffffff',
                                                }}
                                            >
                                                {userInfo.EBalance ?? 0}
                                            </div>
                                        </div>
                                        {!isMobile && (
                                            <div
                                                style={{
                                                    width: 1,
                                                    height: 48,
                                                    background: 'rgba(255, 255, 255, 0.15)',
                                                }}
                                            />
                                        )}
                                        <div style={{ display: 'flex', gap: 20 }}>
                                            <div>
                                                <div
                                                    style={{
                                                        color: heroSecondaryText,
                                                        fontSize: 'var(--ec-font-sm)',
                                                        marginBottom: 4,
                                                    }}
                                                >
                                                    ECID
                                                </div>
                                                <div
                                                    style={{
                                                        fontSize: 'var(--ec-font-sm)',
                                                        fontWeight: 600,
                                                        color: '#ffffff',
                                                    }}
                                                >
                                                    {userInfo.ECID ?? '---'}
                                                </div>
                                            </div>
                                            <div>
                                                <div
                                                    style={{
                                                        color: heroSecondaryText,
                                                        fontSize: 'var(--ec-font-sm)',
                                                        marginBottom: 4,
                                                    }}
                                                >
                                                    {gLang('shop.statusLabel')}
                                                </div>
                                                <div
                                                    style={{
                                                        fontSize: 'var(--ec-font-sm)',
                                                        fontWeight: 600,
                                                        color: '#ffffff',
                                                    }}
                                                >
                                                    {userInfo.status
                                                        ? MEDIA_STATUS_MAP[userInfo.status]
                                                        : '---'}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div
                                        style={{
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: isMobile ? 'flex-start' : 'flex-end',
                                            gap: 8,
                                        }}
                                    >
                                        <Button
                                            ghost
                                            shape="round"
                                            onClick={() => setPurchaseVisible(true)}
                                            style={{
                                                borderColor: 'rgba(255, 255, 255, 0.4)',
                                                color: '#ffffff',
                                                background: 'rgba(255, 255, 255, 0.08)',
                                                fontWeight: 600,
                                            }}
                                        >
                                            {gLang('shop.purchaseLogs.title')}
                                        </Button>
                                        <div
                                            style={{
                                                color: heroSecondaryText,
                                                fontSize: 'var(--ec-font-xs)',
                                            }}
                                        >
                                            {gLang('shop.subtitle')}
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: isMobile
                                        ? '1fr'
                                        : isTablet
                                          ? '1fr'
                                          : 'minmax(0, 1.05fr) minmax(340px, 0.95fr)',
                                    gap: isMobile ? 14 : isTablet ? 16 : 18,
                                    alignItems: 'stretch',
                                }}
                            >
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'space-between',
                                        gap: 12,
                                    }}
                                >
                                    <div
                                        style={{
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: 10,
                                        }}
                                    >
                                        <Tag
                                            bordered={false}
                                            style={{
                                                alignSelf: 'flex-start',
                                                margin: 0,
                                                borderRadius: 999,
                                                padding: '4px 10px',
                                                background: heroPillBackground,
                                                color: '#ffffff',
                                                fontSize: 'var(--ec-font-xs)',
                                                letterSpacing: '0.08em',
                                            }}
                                        >
                                            {gLang('shop.heroEyebrow')}
                                        </Tag>
                                        <Title
                                            level={isMobile ? 3 : 2}
                                            style={{
                                                color: '#ffffff',
                                                margin: 0,
                                                lineHeight: 1.1,
                                                letterSpacing: '-0.04em',
                                                maxWidth: 520,
                                            }}
                                        >
                                            {gLang('shop.heroTitle')}
                                        </Title>
                                        <Paragraph
                                            style={{
                                                margin: 0,
                                                color: heroSecondaryText,
                                                fontSize: isMobile ? 14 : 15,
                                                maxWidth: 500,
                                            }}
                                        >
                                            {gLang('shop.heroSubtitle')}
                                        </Paragraph>
                                    </div>
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 12,
                                            flexWrap: 'wrap',
                                        }}
                                    >
                                        <Button
                                            size="large"
                                            onClick={() =>
                                                catalogRef.current?.scrollIntoView({
                                                    behavior: 'smooth',
                                                    block: 'start',
                                                })
                                            }
                                            style={{
                                                borderRadius: 999,
                                                paddingInline: 22,
                                                background: heroButtonBackground,
                                                color: heroButtonColor,
                                                border: 'none',
                                                fontWeight: 600,
                                            }}
                                        >
                                            {gLang('shop.heroAction')}
                                        </Button>
                                        <div
                                            style={{
                                                display: 'flex',
                                                gap: 10,
                                                flexWrap: 'wrap',
                                                color: heroSecondaryText,
                                                fontSize: 'var(--ec-font-xs)',
                                            }}
                                        >
                                            <span>{gLang('shop.heroTagFeatured')}</span>
                                            <span>·</span>
                                            <span>{gLang('shop.heroTagDeals')}</span>
                                            <span>·</span>
                                            <span>{gLang('shop.heroTagExclusive')}</span>
                                        </div>
                                    </div>
                                </div>

                                <div
                                    style={{
                                        display: 'grid',
                                        gridTemplateColumns:
                                            heroProducts.length > 1 && !isMobile && !isTablet
                                                ? 'repeat(2, minmax(0, 1fr))'
                                                : '1fr',
                                        gap: 12,
                                    }}
                                >
                                    {heroProducts.map(hero => (
                                        <div
                                            key={(hero.product as any).id}
                                            style={{
                                                minHeight: 0,
                                                borderRadius: 16,
                                                padding: 12,
                                                background: 'rgba(255,255,255,0.14)',
                                                border: '1px solid rgba(255,255,255,0.16)',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                justifyContent: 'space-between',
                                                gap: 10,
                                                overflow: 'hidden',
                                                position: 'relative',
                                            }}
                                        >
                                            <div
                                                style={{
                                                    position: 'absolute',
                                                    top: -20,
                                                    right: -10,
                                                    width: isMobile ? 120 : 150,
                                                    height: isMobile ? 120 : 150,
                                                    borderRadius: '50%',
                                                    background:
                                                        'radial-gradient(circle, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0) 72%)',
                                                    pointerEvents: 'none',
                                                }}
                                            />
                                            <div>
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        gap: 8,
                                                        flexWrap: 'wrap',
                                                    }}
                                                >
                                                    {hero.product.extra_config?.product_mode ===
                                                        'lottery' && (
                                                        <Tag
                                                            color="processing"
                                                            style={{ margin: 0 }}
                                                        >
                                                            {gLang('shop.lotteryTag')}
                                                        </Tag>
                                                    )}
                                                    {hero.product.extra_config?.product_mode ===
                                                        'spin_lottery' && (
                                                        <Tag color="purple" style={{ margin: 0 }}>
                                                            {gLang('shop.spinLotteryTag')}
                                                        </Tag>
                                                    )}
                                                    {hero.product.pricing_preview?.mode ===
                                                        'market' && (
                                                        <Tag color="volcano" style={{ margin: 0 }}>
                                                            {gLang('shop.surprisePriceTag')}
                                                        </Tag>
                                                    )}
                                                    {hero.product.pricing_preview?.mode ===
                                                        'discriminatory' && (
                                                        <Tag color="gold" style={{ margin: 0 }}>
                                                            {gLang('shop.exclusivePriceTag')}
                                                        </Tag>
                                                    )}
                                                </div>
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        flexWrap: 'wrap',
                                                        justifyContent: 'space-between',
                                                        gap: 10,
                                                        alignItems: 'center',
                                                        marginTop: 8,
                                                    }}
                                                >
                                                    <div
                                                        style={{ flex: '1 1 120px', minWidth: 120 }}
                                                    >
                                                        <Title
                                                            level={isMobile ? 4 : isTablet ? 4 : 3}
                                                            style={{
                                                                color: '#ffffff',
                                                                margin: '0 0 4px',
                                                                wordBreak: 'break-word',
                                                            }}
                                                        >
                                                            {hero.product.title}
                                                        </Title>
                                                        <Paragraph
                                                            ellipsis={{
                                                                rows: isMobile || isTablet ? 2 : 3,
                                                            }}
                                                            style={{
                                                                color: heroSecondaryText,
                                                                margin: 0,
                                                            }}
                                                        >
                                                            {hero.product.detail ||
                                                                gLang('shop.welcomeMessage')}
                                                        </Paragraph>
                                                    </div>
                                                    <div
                                                        style={{
                                                            flex: '0 0 auto',
                                                            display: 'flex',
                                                            justifyContent:
                                                                isMobile || isTablet
                                                                    ? 'flex-start'
                                                                    : 'center',
                                                        }}
                                                    >
                                                        <SafeImage
                                                            src={hero.itemImage}
                                                            alt={hero.product.title}
                                                            style={{
                                                                width: isMobile
                                                                    ? 64
                                                                    : isTablet
                                                                      ? 72
                                                                      : 76,
                                                                height: isMobile
                                                                    ? 64
                                                                    : isTablet
                                                                      ? 72
                                                                      : 76,
                                                                objectFit: 'contain',
                                                                borderRadius: 16,
                                                                background:
                                                                    'rgba(255,255,255,0.14)',
                                                                padding: 6,
                                                                boxShadow:
                                                                    '0 14px 30px rgba(9, 20, 54, 0.18)',
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            <div
                                                style={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    gap: 12,
                                                }}
                                            >
                                                <div>
                                                    <div
                                                        style={{
                                                            color: heroSecondaryText,
                                                            fontSize: 'var(--ec-font-xs)',
                                                        }}
                                                    >
                                                        {hero.product.pricing_preview?.mode ===
                                                        'market'
                                                            ? gLang('shop.currentSurprisePrice')
                                                            : gLang('shop.heroPriceLabel')}
                                                    </div>
                                                    <div
                                                        style={{
                                                            fontSize: isMobile
                                                                ? 20
                                                                : isTablet
                                                                  ? 22
                                                                  : 24,
                                                            fontWeight: 700,
                                                        }}
                                                    >
                                                        {Number(hero.product.price ?? 0)}
                                                    </div>
                                                </div>
                                                <Button
                                                    type="primary"
                                                    shape="round"
                                                    icon={<RightOutlined />}
                                                    onClick={() =>
                                                        setSelectedProduct({
                                                            ...hero.product,
                                                            imageUrl: hero.itemImage,
                                                        } as any)
                                                    }
                                                >
                                                    {gLang('shop.immediatelyPurchase')}
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div
                    ref={catalogRef}
                    style={{
                        width: '100%',
                    }}
                >
                    {userInfo &&
                        userInfo.status !== MediaStatus.ActiveCreator &&
                        userInfo.status !== MediaStatus.ExcellentCreator &&
                        !(
                            userInfo.status === MediaStatus.PendingReview && userInfo.EBalance !== 0
                        ) && (
                            <Alert
                                message={gLang('shop.insufficientPermission')}
                                type="warning"
                                showIcon
                                style={{
                                    marginBottom: 16,
                                    position: 'relative',
                                    zIndex: 'var(--ec-z-raised)',
                                }}
                            />
                        )}

                    <Space direction="vertical" style={{ width: '100%' }} size="large">
                        <div style={buildEnterMotionStyle(1)}>
                            <ProductToolbar
                                screens={screens}
                                gLang={gLang}
                                searchValue={searchValue}
                                onSearchValueChange={setSearchValue}
                                onSearch={handleSearch}
                                sortKey={sortKey}
                                onSortKeyChange={key => setSortKey(key)}
                                tabItems={tabItems}
                                activeCategory={activeCategory}
                                onActiveCategoryChange={setActiveCategory}
                                disabled={productsLoading}
                            />
                        </div>

                        {displaySections.length > 0 ? (
                            <Space
                                direction="vertical"
                                size={isMobile ? 'small' : 'middle'}
                                style={{ width: '100%' }}
                            >
                                {displaySections.map((section, index) =>
                                    renderSection(section, index)
                                )}
                            </Space>
                        ) : (
                            <div
                                style={{
                                    padding: '32px 0',
                                    ...buildEnterMotionStyle(2),
                                }}
                            >
                                <Empty
                                    description={
                                        <span style={{ color: emptyColor }}>
                                            {getEmptyDescription()}
                                        </span>
                                    }
                                />
                            </div>
                        )}
                    </Space>
                </div>
            </Space>
            <ProductModal
                media={userInfo ?? null}
                product={selectedProduct}
                onClose={() => {
                    handleInfo();
                    setSelectedProduct(null);
                }}
                balance={userInfo?.EBalance ?? 0}
                defaultImage={defaultImage}
                onSuccess={handleInfo}
            />
            <PurchaseLogsModal
                open={purchaseVisible}
                onClose={() => setPurchaseVisible(false)}
                getTitleById={getTitleById}
                messageApi={messageApi}
            />
        </PageShell>
    );
}
