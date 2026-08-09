import { useEffect, useMemo, useRef, useState } from 'react';
import {
    App,
    Button,
    Card,
    Empty,
    Grid,
    Segmented,
    Skeleton,
    Space,
    Tag,
    Typography,
    theme,
} from 'antd';
import { CrownOutlined, TrophyOutlined } from '@ant-design/icons';
import { PageHeader, PageShell } from '@common/components/PageLayout';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { useAuth } from '@common/contexts/AuthContext';
import usePageTitle from '@common/hooks/usePageTitle';
import { useTheme } from '@common/contexts/ThemeContext';

const { Text } = Typography;

type LeaderboardMode = 'total' | 'weekly';

type SeedLeaderboardItem = {
    rank: number;
    nickname: string;
    experience: number;
    title?: string;
    scope?: LeaderboardMode;
};

const getRankColor = (rank: number) => {
    if (rank === 1) return 'gold';
    if (rank === 2) return 'purple';
    if (rank === 3) return 'volcano';
    return 'blue';
};

const getRankTitleKey = (rank: number) => {
    if (rank === 1) return 'feedback.draw.rankTitles.1';
    if (rank === 2) return 'feedback.draw.rankTitles.2';
    if (rank === 3) return 'feedback.draw.rankTitles.3';
    if (rank <= 10) return 'feedback.draw.rankTitles.4';
    return 'feedback.draw.rankTitles.5';
};

export default function FeedbackSeedLeaderboard() {
    usePageTitle();
    const { message: messageApi } = App.useApp();
    const { user } = useAuth();
    const { getThemeColor } = useTheme();
    const screens = Grid.useBreakpoint();
    const { token } = theme.useToken();
    const [mode, setMode] = useState<LeaderboardMode>('total');
    const [loading, setLoading] = useState(true);
    const [showSkeleton, setShowSkeleton] = useState(true);
    const loadingStartRef = useRef(Date.now());
    const [total, setTotal] = useState<SeedLeaderboardItem[]>([]);
    const [weekly, setWeekly] = useState<SeedLeaderboardItem[]>([]);

    const currentList = useMemo(() => (mode === 'total' ? total : weekly), [mode, total, weekly]);

    useEffect(() => {
        if (!user?.openid) {
            setLoading(false);
            return;
        }
        loadingStartRef.current = Date.now();
        setLoading(true);
        fetchData({
            url: '/feedback/experience/leaderboard',
            method: 'GET',
            data: {},
            setData: (data: any) => {
                const payload = data?.data ?? data;
                setTotal(payload?.total ?? payload?.data ?? []);
                setWeekly(payload?.weekly ?? []);
            },
        })
            .catch(() => {
                messageApi.error(gLang('feedback.draw.leaderboardLoadFailed'));
            })
            .finally(() => setLoading(false));
    }, [messageApi, user?.openid]);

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

    if (!user) {
        return (
            <PageShell variant="standard">
                <Card style={{ borderRadius: 8 }}>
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
                title={gLang('feedback.draw.leaderboard')}
                description={gLang('feedback.draw.leaderboardSubtitle')}
                back={{ to: '/feedback', label: gLang('feedback.title') }}
            />
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
                <Segmented
                    value={mode}
                    onChange={value => setMode(value as LeaderboardMode)}
                    options={[
                        {
                            value: 'total',
                            label: gLang('feedback.draw.totalLeaderboard'),
                        },
                        {
                            value: 'weekly',
                            label: gLang('feedback.draw.weeklyLeaderboard'),
                        },
                    ]}
                    block={screens.xs}
                />

                {showSkeleton ? (
                    <Skeleton active paragraph={{ rows: 8 }} />
                ) : currentList.length === 0 ? (
                    <Card
                        style={{
                            borderRadius: 8,
                            background: getThemeColor({ light: '#ffffff', dark: '#1a1a1a' }),
                        }}
                    >
                        <Empty description={gLang('feedback.draw.leaderboardEmpty')} />
                    </Card>
                ) : (
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: screens.lg
                                ? 'repeat(3, minmax(0, 1fr))'
                                : screens.md
                                  ? 'repeat(2, minmax(0, 1fr))'
                                  : '1fr',
                            gap: 12,
                        }}
                    >
                        {currentList.map(item => {
                            const color = getRankColor(item.rank);
                            const isTop = item.rank <= 3;
                            return (
                                <Card
                                    key={`${mode}-${item.rank}-${item.nickname}`}
                                    style={{
                                        borderRadius: 8,
                                        minWidth: 0,
                                        background: getThemeColor({
                                            light: '#ffffff',
                                            dark: '#1a1a1a',
                                        }),
                                        borderColor: isTop
                                            ? getThemeColor({
                                                  light: token.colorPrimaryBorder,
                                                  dark: '#5b4630',
                                              })
                                            : getThemeColor({
                                                  light: token.colorBorderSecondary,
                                                  dark: '#303030',
                                              }),
                                    }}
                                    styles={{
                                        body: {
                                            padding: screens.xs ? 12 : 16,
                                        },
                                    }}
                                >
                                    <div
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: `${screens.xs ? 44 : 52}px minmax(0, 1fr) auto`,
                                            alignItems: 'center',
                                            columnGap: 12,
                                            width: '100%',
                                            minWidth: 0,
                                        }}
                                    >
                                        <div
                                            style={{
                                                width: screens.xs ? 44 : 52,
                                                height: screens.xs ? 44 : 52,
                                                borderRadius: 8,
                                                display: 'grid',
                                                placeItems: 'center',
                                                background:
                                                    item.rank === 1
                                                        ? getThemeColor({
                                                              light: token.gold1,
                                                              dark: '#2b1d0e',
                                                          })
                                                        : item.rank === 2
                                                          ? getThemeColor({
                                                                light: token.purple1,
                                                                dark: '#1f1b2e',
                                                            })
                                                          : getThemeColor({
                                                                light: token.colorFillSecondary,
                                                                dark: '#111827',
                                                            }),
                                                color: token.colorText,
                                                flexShrink: 0,
                                            }}
                                        >
                                            {isTop ? (
                                                <CrownOutlined
                                                    style={{ fontSize: 'var(--ec-font-lg)' }}
                                                />
                                            ) : (
                                                <TrophyOutlined
                                                    style={{ fontSize: 'var(--ec-font-lg)' }}
                                                />
                                            )}
                                        </div>
                                        <div style={{ minWidth: 0, flex: 1 }}>
                                            <Space wrap size={6}>
                                                <Tag color={color} style={{ margin: 0 }}>
                                                    #{item.rank}
                                                </Tag>
                                                <Tag
                                                    color={color}
                                                    style={{
                                                        margin: 0,
                                                        maxWidth: '100%',
                                                        overflow: 'hidden',
                                                        textOverflow: 'ellipsis',
                                                        whiteSpace: 'nowrap',
                                                        verticalAlign: 'bottom',
                                                    }}
                                                >
                                                    {item.title ||
                                                        gLang(getRankTitleKey(item.rank))}
                                                </Tag>
                                            </Space>
                                            <Text
                                                strong
                                                style={{
                                                    display: 'block',
                                                    marginTop: 8,
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                                                {item.nickname}
                                            </Text>
                                        </div>
                                        <div
                                            style={{
                                                textAlign: 'right',
                                                flexShrink: 0,
                                                whiteSpace: 'nowrap',
                                                display: 'flex',
                                                alignItems: 'baseline',
                                                gap: 4,
                                            }}
                                        >
                                            <Text strong style={{ fontSize: screens.xs ? 18 : 22 }}>
                                                {item.experience}
                                            </Text>
                                            <Text
                                                type="secondary"
                                                style={{ fontSize: 'var(--ec-font-xs)' }}
                                            >
                                                {gLang('feedback.draw.seedUnitShort')}
                                            </Text>
                                        </div>
                                    </div>
                                </Card>
                            );
                        })}
                    </div>
                )}
            </Space>
        </PageShell>
    );
}
