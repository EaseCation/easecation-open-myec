import React from 'react';
import { FaUsers } from 'react-icons/fa';
import CardItem from '../CardItem/CardItem';
import { renderTextWithLinks, parseModalOpenCommand } from '../../utils/announcementUtils';
import { Announcement } from '@ecuc/shared/types/media.types';

interface AnnouncementCardProps {
    announcement: Announcement;
    onClick: () => void;
    recruitmentAccent: string;
    fadeInDelay?: number;
    onModalOpen?: (modalName: string) => void;
}

const AnnouncementCard: React.FC<AnnouncementCardProps> = ({
    announcement,
    onClick,
    recruitmentAccent,
    fadeInDelay = 0,
    onModalOpen,
}) => {
    // 检查公告内容中是否包含特殊命令（特殊命令通常在content中）
    const modalName = parseModalOpenCommand(announcement.content);

    // 处理点击事件：如果有特殊命令且提供了回调，则打开指定模态框；否则使用默认行为
    const handleClick = () => {
        if (modalName && onModalOpen) {
            onModalOpen(modalName);
        } else {
            onClick();
        }
    };
    return (
        <CardItem
            Icon={FaUsers}
            color={recruitmentAccent}
            title={announcement.card}
            description={<span>{renderTextWithLinks(announcement.carddesc)}</span>}
            onClick={handleClick}
            fadeInDelay={fadeInDelay}
        />
    );
};

export default AnnouncementCard;
