import React from 'react';
import { Tag, Tooltip } from 'antd';
import { gLang } from '@common/language';
import './JudgementConsentBadge.css';

const jLang = (path: string, params?: { [key: string]: string | number }) =>
    gLang(`judgement.consent.${path}`, params);

type ConsentSideStatus = 'consented' | 'pending' | 'declined';
type ConsentBadgeTone = 'pending' | 'declined' | 'mixed';

export type JudgementConsentBadgeProps = {
    plaintiffConsented: boolean;
    defendantConsented: boolean;
    plaintiffConsentDecidedAt?: string | null;
    defendantConsentDecidedAt?: string | null;
};

const getSideStatus = (consented: boolean, decidedAt?: string | null): ConsentSideStatus => {
    if (consented) return 'consented';
    if (decidedAt) return 'declined';
    return 'pending';
};

const sideTooltip = (sideLabel: string, status: ConsentSideStatus) => {
    if (status === 'consented') {
        return jLang('consentBadgeConsented', { side: sideLabel });
    }
    if (status === 'declined') {
        return jLang('consentBadgeDeclined', { side: sideLabel });
    }
    return jLang('consentBadgePending', { side: sideLabel });
};

const getBadgeTone = (statuses: ConsentSideStatus[]): ConsentBadgeTone => {
    const hasPending = statuses.includes('pending');
    const hasDeclined = statuses.includes('declined');

    if (hasPending && hasDeclined) return 'mixed';
    if (hasDeclined) return 'declined';
    return 'pending';
};

const getStatusLabel = (status: ConsentSideStatus) => {
    if (status === 'declined') return jLang('consentBadgeDeclinedLabel');
    return jLang('consentBadgePendingLabel');
};

const getBadgeLabel = (sides: { label: string; status: ConsentSideStatus }[]) => {
    const [firstSide] = sides;
    const sameStatus = sides.every(side => side.status === firstSide.status);

    if (sides.length === 2 && sameStatus) {
        return `${jLang('consentBadgeBothSides')}${getStatusLabel(firstSide.status)}`;
    }

    return sides.map(side => `${side.label}${getStatusLabel(side.status)}`).join(' · ');
};

const JudgementConsentBadge: React.FC<JudgementConsentBadgeProps> = ({
    plaintiffConsented,
    defendantConsented,
    plaintiffConsentDecidedAt,
    defendantConsentDecidedAt,
}) => {
    if (plaintiffConsented && defendantConsented) {
        return null;
    }

    const plaintiffStatus = getSideStatus(plaintiffConsented, plaintiffConsentDecidedAt);
    const defendantStatus = getSideStatus(defendantConsented, defendantConsentDecidedAt);
    const plaintiffLabel = jLang('consentBadgePlaintiffShort');
    const defendantLabel = jLang('consentBadgeDefendantShort');
    const unresolvedSides = [
        { key: 'plaintiff', label: plaintiffLabel, status: plaintiffStatus },
        { key: 'defendant', label: defendantLabel, status: defendantStatus },
    ].filter(side => side.status !== 'consented');
    const tone = getBadgeTone(unresolvedSides.map(side => side.status));
    const label = getBadgeLabel(unresolvedSides);
    const tooltipTitle = unresolvedSides
        .map(side => sideTooltip(side.label, side.status))
        .join('；');

    return (
        <Tooltip title={tooltipTitle}>
            <Tag bordered={false} className={`ec-judgement-consent-badge is-${tone}`}>
                <span className="ec-judgement-consent-badge-dot" aria-hidden />
                <span className="ec-judgement-consent-badge-text">{label}</span>
            </Tag>
        </Tooltip>
    );
};

export default JudgementConsentBadge;
