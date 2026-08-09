import React from 'react';
import { Tag, Space, Button, Select, List } from 'antd';
import {
    renderTextWithLinks,
    isAnnouncementActive,
    POPUP_SETTING_OPTIONS,
    PopupSetting,
} from '../../utils/announcementUtils';
import { gLang } from '../../language';
import { Announcement } from '@ecuc/shared/types/media.types';
import { useTheme } from '../../contexts/ThemeContext';
import { ResponsiveModal } from '../Overlay';

interface AnnouncementModalProps {
    visible: boolean;
    onClose: () => void;
    onShowHistory: () => void;
    announcements: Announcement[];
    popupSetting: PopupSetting;
    onPopupSettingChange: (setting: PopupSetting) => void;
    latestActiveAnnouncement: Announcement | null;
    onModalOpen?: (modalName: string) => void;
}

const AnnouncementModal: React.FC<AnnouncementModalProps> = ({
    visible,
    onClose,
    onShowHistory,
    announcements,
    popupSetting,
    onPopupSettingChange,
    onModalOpen,
}) => {
    useTheme();
    const activeAnnouncements = announcements.filter(isAnnouncementActive);

    const popupSettingOptions = POPUP_SETTING_OPTIONS.map(option => {
        const labelValue = gLang(option.labelKey);
        const label = labelValue === option.labelKey ? option.fallback : labelValue;
        return {
            value: option.value,
            label,
        };
    });

    return (
        <ResponsiveModal
            size="standard"
            title={gLang('announcement.modal.title')}
            open={visible}
            onCancel={onClose}
            footer={[
                <Space key="popup-setting">
                    <Select<PopupSetting>
                        value={popupSetting}
                        options={popupSettingOptions}
                        onChange={value => {
                            const setting: PopupSetting = value ?? 'any';
                            onPopupSettingChange(setting);
                        }}
                        styles={{ popup: { root: { minWidth: 120 } } }}
                        popupMatchSelectWidth={false}
                    />
                </Space>,
                <Button key="history" type="default" onClick={onShowHistory}>
                    {gLang('announcement.modal.history')}
                </Button>,
                <Button key="close" onClick={onClose}>
                    {gLang('announcement.modal.close')}
                </Button>,
            ]}
        >
            <List
                dataSource={activeAnnouncements || []}
                renderItem={announcement => (
                    <List.Item key={announcement.id}>
                        <List.Item.Meta
                            title={
                                <Space align="center">
                                    <Tag color="blue" style={{ fontSize: 'var(--ec-font-md)' }}>
                                        {gLang('announcement.modal.active')}
                                    </Tag>
                                    <span
                                        style={{ fontSize: 'var(--ec-font-lg)', fontWeight: '500' }}
                                    >
                                        {announcement.title}
                                    </span>
                                </Space>
                            }
                            description={
                                <Space direction="vertical" size={4}>
                                    <div
                                        style={{
                                            whiteSpace: 'pre-wrap',
                                            color: '#666',
                                            fontSize: 'var(--ec-font-md)',
                                        }}
                                    >
                                        {renderTextWithLinks(announcement.content, onModalOpen)}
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
        </ResponsiveModal>
    );
};

export default AnnouncementModal;
