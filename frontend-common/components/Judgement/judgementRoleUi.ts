import { gLang } from '@common/language';
import {
    JudgementActorRole,
    JudgementMessageDto,
    JudgementWitnessDto,
    JudgementWitnessSlotDto,
} from '@ecuc/shared/types/judgement.types';

export type JudgementPartyRole = JudgementActorRole.Plaintiff | JudgementActorRole.Defendant;

const jLang = (path: string, params?: Record<string, string | number>) =>
    gLang(`judgement.${path}`, params);

/** 举报方 / 被举报方 Tag 色：双方各自一套中性色系，协同见证继承所属方 */
export const JUDGEMENT_PARTY_ROLE_TAG_COLOR: Record<JudgementPartyRole, string> = {
    [JudgementActorRole.Plaintiff]: 'blue',
    [JudgementActorRole.Defendant]: 'gold',
};

export const JUDGEMENT_OTHER_ROLE_TAG_COLOR: Partial<Record<JudgementActorRole, string>> = {
    [JudgementActorRole.Jury]: 'green',
    [JudgementActorRole.Public]: 'blue',
    [JudgementActorRole.Admin]: 'purple',
};

export const formatJudgementWitnessSideLabel = (
    sideRole?: JudgementPartyRole | null
): string => {
    if (!sideRole) {
        return jLang('role.witness');
    }
    const side =
        sideRole === JudgementActorRole.Defendant
            ? jLang('role.defendant')
            : jLang('role.plaintiff');
    return jLang('discussion.witnessLabel', { side });
};

export const getJudgementPartySideRole = (
    actorRole: JudgementActorRole,
    witnessForRole?: JudgementPartyRole | null
): JudgementPartyRole | null => {
    if (actorRole === JudgementActorRole.Plaintiff || actorRole === JudgementActorRole.Defendant) {
        return actorRole;
    }
    if (
        actorRole === JudgementActorRole.Witness &&
        (witnessForRole === JudgementActorRole.Plaintiff ||
            witnessForRole === JudgementActorRole.Defendant)
    ) {
        return witnessForRole;
    }
    return null;
};

export const getJudgementSideRoleClass = (sideRole: JudgementPartyRole): string =>
    sideRole === JudgementActorRole.Plaintiff ? 'role-plaintiff' : 'role-defendant';

export const getJudgementRoleTagClassName = (
    actorRole: JudgementActorRole,
    witnessForRole?: JudgementPartyRole | null
): string => {
    const sideRole = getJudgementPartySideRole(actorRole, witnessForRole);
    if (!sideRole) return 'ec-judgement-role-tag';
    return ['ec-judgement-role-tag', getJudgementSideRoleClass(sideRole)].join(' ');
};

/** 双方 Tag 统一走 CSS 变量，避免 Ant Design 预设色偏离同色系 */
export const getJudgementActorTagColor = (
    role: JudgementActorRole,
    witnessForRole?: JudgementPartyRole | null
): string | undefined => {
    if (getJudgementPartySideRole(role, witnessForRole)) {
        return undefined;
    }
    return JUDGEMENT_OTHER_ROLE_TAG_COLOR[role] || 'default';
};

export const getJudgementActorRoleClass = (
    role: JudgementActorRole,
    witnessForRole?: JudgementPartyRole | null
): string => {
    const sideRole = getJudgementPartySideRole(role, witnessForRole);
    if (sideRole) {
        return getJudgementSideRoleClass(sideRole);
    }
    if (role === JudgementActorRole.Witness) return 'role-witness';
    if (role === JudgementActorRole.Jury) return 'role-jury';
    if (role === JudgementActorRole.Public) return 'role-public';
    if (role === JudgementActorRole.Admin) return 'role-admin';
    return '';
};

export type WitnessAliasMap = Map<string, string>;

const witnessAliasKeys = (parts: {
    id?: number;
    ecid?: string | null;
    openid?: string | null;
    displayName?: string | null;
}): string[] => {
    const keys: string[] = [];
    if (parts.id != null) keys.push(`id:${parts.id}`);
    if (parts.ecid) keys.push(`ecid:${parts.ecid}`);
    if (parts.openid) keys.push(`openid:${parts.openid}`);
    if (parts.displayName) keys.push(`name:${parts.displayName}`);
    return keys;
};

const registerWitnessAlias = (map: WitnessAliasMap, keys: string[], label: string) => {
    keys.forEach(key => {
        if (!map.has(key)) {
            map.set(key, label);
        }
    });
};

/** 按加入顺序为协同见证生成「见证人1 / 见证人2」别名映射（用户端脱敏） */
export const buildWitnessAliasMap = (
    slots: JudgementWitnessSlotDto[],
    messages: JudgementMessageDto[] = []
): WitnessAliasMap => {
    const map: WitnessAliasMap = new Map();
    const witnesses = slots
        .map(slot => slot.activeWitness)
        .filter((witness): witness is JudgementWitnessDto => Boolean(witness))
        .sort(
            (left, right) =>
                new Date(left.joinedAt).getTime() - new Date(right.joinedAt).getTime()
        );

    witnesses.forEach((witness, index) => {
        registerWitnessAlias(
            map,
            witnessAliasKeys(witness),
            jLang('role.witnessAlias', { index: index + 1 })
        );
    });

    let nextIndex = witnesses.length + 1;
    const sortedMessages = [...messages].sort(
        (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
    );

    for (const message of sortedMessages) {
        if (message.actorRole !== JudgementActorRole.Witness) continue;
        if (resolveWitnessAlias(map, message)) continue;

        const label = jLang('role.witnessAlias', { index: nextIndex++ });
        registerWitnessAlias(map, witnessAliasKeys(message), label);
    }

    return map;
};

export const resolveWitnessAlias = (
    map: WitnessAliasMap,
    source: JudgementMessageDto | JudgementWitnessDto
): string | null => {
    for (const key of witnessAliasKeys(source)) {
        const label = map.get(key);
        if (label) return label;
    }
    return null;
};
