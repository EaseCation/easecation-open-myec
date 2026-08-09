// 文档中心

import CardItem, { CardItemGrid } from '@common/components/CardItem/CardItem';
import { PageHeader, PageShell } from '@common/components/PageLayout';
import { IoDocumentText } from 'react-icons/io5';
import { FaUsers, FaShoppingCart, FaCrown, FaGift } from 'react-icons/fa';
import { gLang } from '@common/language';
import usePageTitle from '@common/hooks/usePageTitle';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import { buildEnterMotionStyle } from '@common/utils/motion';

const DocumentCenter = () => {
    usePageTitle(); // 使用页面标题管理Hook
    const { getThemeColor } = useTheme();
    const documentCards = [
        {
            key: 'general',
            title: gLang('documentCenter.general.title'),
            desc: gLang('documentCenter.general.desc'),
            route: '/general-guidelines',
            Icon: IoDocumentText,
            color: getThemeColor({
                light: '#1890ff',
                dark: '#69c0ff',
                custom: {
                    blackOrange: CUSTOM_THEME_PALETTES.blackOrange.accent,
                    whiteMinimal: CUSTOM_THEME_PALETTES.whiteMinimal.accent,
                },
            }),
        },
        {
            key: 'media',
            title: gLang('documentCenter.media.title'),
            desc: gLang('documentCenter.media.desc'),
            route: '/media-guidelines',
            Icon: FaCrown,
            color: getThemeColor({
                light: '#faad14',
                dark: '#ffb74d',
                custom: {
                    blackOrange: CUSTOM_THEME_PALETTES.blackOrange.accent,
                    whiteMinimal: CUSTOM_THEME_PALETTES.whiteMinimal.accent,
                },
            }),
        },
        {
            key: 'shop',
            title: gLang('documentCenter.shop.title'),
            desc: gLang('documentCenter.shop.desc'),
            route: '/shop-guidelines',
            Icon: FaShoppingCart,
            color: getThemeColor({
                light: '#52c41a',
                dark: '#7ed321',
                custom: {
                    blackOrange: CUSTOM_THEME_PALETTES.blackOrange.accent,
                    whiteMinimal: CUSTOM_THEME_PALETTES.whiteMinimal.accent,
                },
            }),
        },
        {
            key: 'player',
            title: gLang('documentCenter.player.title'),
            desc: gLang('documentCenter.player.desc'),
            route: '/player-guidelines',
            Icon: FaUsers,
            color: getThemeColor({
                light: '#722ed1',
                dark: '#b37feb',
                custom: {
                    blackOrange: CUSTOM_THEME_PALETTES.blackOrange.accent,
                    whiteMinimal: CUSTOM_THEME_PALETTES.whiteMinimal.accent,
                },
            }),
        },
        {
            key: 'playerSupplement',
            title: gLang('documentCenter.playerSupplement.title'),
            desc: gLang('documentCenter.playerSupplement.desc'),
            route: '/player-guidelines-supplement',
            Icon: IoDocumentText,
            color: getThemeColor({
                light: '#13c2c2',
                dark: '#5cdbd3',
                custom: {
                    blackOrange: CUSTOM_THEME_PALETTES.blackOrange.accent,
                    whiteMinimal: CUSTOM_THEME_PALETTES.whiteMinimal.accent,
                },
            }),
        },
        {
            key: 'lotteries',
            title: gLang('documentCenter.lotteries.title'),
            desc: gLang('documentCenter.lotteries.desc'),
            route: '/lotteries',
            Icon: FaGift,
            color: getThemeColor({
                light: '#eb2f96',
                dark: '#ff85c0',
                custom: {
                    blackOrange: CUSTOM_THEME_PALETTES.blackOrange.accent,
                    whiteMinimal: CUSTOM_THEME_PALETTES.whiteMinimal.accent,
                },
            }),
        },
    ];
    return (
        <PageShell variant="standard">
            <div style={buildEnterMotionStyle(0)}>
                <PageHeader
                    variant="center"
                    title={gLang('documentCenter.title')}
                    description={gLang('documentCenter.description')}
                />
            </div>
            <CardItemGrid>
                {documentCards.map((doc, index) => (
                    <CardItem
                        key={doc.key}
                        Icon={doc.Icon}
                        color={doc.color}
                        title={doc.title}
                        description={doc.desc}
                        fadeInDelay={0.1 + index * 0.05}
                        to={doc.route}
                    />
                ))}
            </CardItemGrid>
        </PageShell>
    );
};

export default DocumentCenter;
