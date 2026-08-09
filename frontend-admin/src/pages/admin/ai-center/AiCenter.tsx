//AI中心页面组件
//Usage: Displayed when user accesses the AI center page.

import React, { useMemo } from 'react';
import CardItem, { CardItemGrid } from '@common/components/CardItem/CardItem';
import { PageHeader, PageShell } from '@common/components/PageLayout';
import usePageTitle from '@common/hooks/usePageTitle';
import { gLang } from '@common/language';
import {
    SafetyCertificateOutlined,
    PartitionOutlined,
    SlidersOutlined,
    ApartmentOutlined,
} from '@ant-design/icons';

const AiCenter: React.FC = () => {
    usePageTitle();

    const cards = useMemo(() => {
        return [
            {
                key: 'system-risk-control',
                title: gLang('aiCenter.autoReject.title'),
                description: gLang('aiCenter.autoReject.intro'),
                to: '/ai-center/system-risk-control',
                Icon: SafetyCertificateOutlined,
                color: '#1677ff',
            },
            {
                key: 'ticket-auto-entrust',
                title: gLang('aiCenter.autoEntrust.title'),
                description: gLang('aiCenter.autoEntrust.intro'),
                to: '/ai-center/ticket-auto-entrust',
                Icon: PartitionOutlined,
                color: '#13c2c2',
            },
            {
                key: 'channel-limit',
                title: gLang('aiCenter.channelLimit.title'),
                description: gLang('aiCenter.channelLimit.intro'),
                to: '/ai-center/channel-limit',
                Icon: SlidersOutlined,
                color: '#fa8c16',
            },
            {
                key: 'auto-process-rules',
                title: gLang('aiCenter.autoProcess.title'),
                description: gLang('aiCenter.autoProcess.intro'),
                to: '/ai-center/auto-process-rules',
                Icon: ApartmentOutlined,
                color: '#0f766e',
            },
        ];
    }, []);

    return (
        <PageShell variant="wide">
            <PageHeader
                variant="center"
                title={gLang('aiCenter.title')}
                description={gLang('aiCenter.home.intro')}
            />
            <CardItemGrid>
                {cards.map(card => (
                    <CardItem
                        key={card.key}
                        Icon={card.Icon}
                        color={card.color}
                        title={card.title}
                        description={card.description}
                        to={card.to}
                    />
                ))}
            </CardItemGrid>
        </PageShell>
    );
};

export default AiCenter;
