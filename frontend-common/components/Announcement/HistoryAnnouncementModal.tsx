import React from 'react';
import { List, Tag, Space } from 'antd';
import { renderTextWithLinks, isAnnouncementActive } from '../../utils/announcementUtils';
import { Announcement } from '@ecuc/shared/types/media.types';
import { TimeConverter } from '../TimeConverter';
import { gLang } from '../../language';
import { ResponsiveDrawer } from '../Overlay';

interface HistoryAnnouncementModalProps {
    visible: boolean;
    onClose: () => void;
    announcements: Announcement[];
    onModalOpen?: (modalName: string) => void;
}

const HistoryAnnouncementModal: React.FC<HistoryAnnouncementModalProps> = ({
    visible,
    onClose,
    announcements,
    onModalOpen,
}) => {
    const inactiveAnnouncements = announcements.filter(
        announcement => !isAnnouncementActive(announcement)
    );

    return (
        <ResponsiveDrawer
            size="large"
            title={gLang('announcement.modal.history')}
            open={visible}
            onClose={onClose}
        >
            <List
                dataSource={inactiveAnnouncements || []}
                renderItem={announcement => (
                    <List.Item key={announcement.id}>
                        <List.Item.Meta
                            title={
                                <Space align="center">
                                    <Tag color="gray" style={{ fontSize: 'var(--ec-font-md)' }}>
                                        {gLang('announcement.modal.inactive')}
                                    </Tag>
                                    <span
                                        style={{ fontSize: 'var(--ec-font-lg)', fontWeight: '500' }}
                                    >
                                        {announcement.title}
                                    </span>
                                    {announcement.autoShow && (
                                        <Tag
                                            color="orange"
                                            style={{ fontSize: 'var(--ec-font-xs)' }}
                                        >
                                            {gLang('announcement.modal.autoShow')}
                                        </Tag>
                                    )}
                                </Space>
                            }
                            description={
                                <Space direction="vertical" size={4} style={{ width: '100%' }}>
                                    <div
                                        style={{
                                            whiteSpace: 'pre-wrap',
                                            color: '#666',
                                            fontSize: 'var(--ec-font-md)',
                                        }}
                                    >
                                        {renderTextWithLinks(announcement.content, onModalOpen)}
                                    </div>
                                    <div style={{ fontSize: 'var(--ec-font-xs)', color: '#999' }}>
                                        {gLang('announcement.modal.startTime')}:{' '}
                                        <TimeConverter utcTime={announcement.startTime} />
                                        {announcement.endTime && (
                                            <>
                                                {' - ' + gLang('announcement.modal.endTime') + ': '}
                                                <TimeConverter utcTime={announcement.endTime} />
                                            </>
                                        )}
                                    </div>
                                </Space>
                            }
                        />
                    </List.Item>
                )}
                locale={{
                    emptyText: gLang('announcement.modal.empty'),
                }}
            />
        </ResponsiveDrawer>
    );
};

export default HistoryAnnouncementModal;
