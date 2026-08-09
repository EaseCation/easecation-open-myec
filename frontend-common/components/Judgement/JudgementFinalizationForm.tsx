import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormInstance } from 'antd';

import {
    App,
    Button,
    Checkbox,
    Col,
    Form,
    Input,
    InputNumber,
    Row,
    Select,
    Space,
    Tooltip,
    Typography,
} from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { gLang } from '@common/language';
import {
    FinalizeJudgementRequest,
    JudgementFinalActionRequest,
    JudgementFinalPunishmentType,
    ReputationPenaltyItem,
} from '@ecuc/shared/types/judgement.types';
import { ResponsiveModal } from '@common/components/Overlay';

const { Text } = Typography;

const CACHE_KEY = 'ecuc.judgement.finalActions.v1';
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const DEFAULT_HACK_HOURS = 87600;

type CachedAction = {
    savedAt: number;
    action: JudgementFinalActionRequest;
};

type FinalizationCaseInfo = {
    defendantEcid?: string | null;
    plaintiffEcid?: string | null;
};

export type JudgementPunishmentTemplate = {
    id: string;
    label: string;
    punishmentType: JudgementFinalPunishmentType;
    hours?: number;
    reason: string;
};

type JudgementFinalizationFormProps = {
    form: FormInstance<FinalizeJudgementRequest>;
    caseInfo: FinalizationCaseInfo;
    punishmentTemplates?: JudgementPunishmentTemplate[];
    disabled?: boolean;
    submitting?: boolean;
    submitText?: string;
    onFinish: (values: FinalizeJudgementRequest) => void | Promise<void>;
};

const jLang = (path: string, params?: { [key: string]: string | number }) =>
    gLang(`judgement.${path}`, params);

const PENALTY_TEXT: Record<ReputationPenaltyItem, string> = {
    [ReputationPenaltyItem.Loser]: jLang('penalty.loser'),
    [ReputationPenaltyItem.MaliciousReport]: jLang('penalty.maliciousReport'),
    [ReputationPenaltyItem.MaliciousAppeal]: jLang('penalty.maliciousAppeal'),
    [ReputationPenaltyItem.ForgedEvidence]: jLang('penalty.forgedEvidence'),
    [ReputationPenaltyItem.Absence]: jLang('penalty.absence'),
    [ReputationPenaltyItem.PersonalAttack]: jLang('penalty.personalAttack'),
};

const RESULT_OPTIONS = [
    { label: jLang('preview.resultViolation'), value: 'VIOLATION_CONFIRMED' },
    { label: jLang('preview.resultNoViolation'), value: 'NO_VIOLATION' },
    { label: jLang('preview.resultInsufficientEvidence'), value: 'INSUFFICIENT_EVIDENCE' },
    { label: jLang('preview.resultPartial'), value: 'PARTIALLY_ESTABLISHED' },
];

const PUNISHMENT_OPTIONS = [
    { label: jLang('finalAction.noPunishment'), value: JudgementFinalPunishmentType.None },
    { label: jLang('finalAction.ban'), value: JudgementFinalPunishmentType.Ban },
    { label: jLang('finalAction.hack'), value: JudgementFinalPunishmentType.Hack },
    { label: jLang('finalAction.mute'), value: JudgementFinalPunishmentType.Mute },
    {
        label: jLang('finalAction.freezeScoreTop'),
        value: JudgementFinalPunishmentType.FreezeScoreTop,
    },
    { label: jLang('finalAction.restrictNick'), value: JudgementFinalPunishmentType.RestrictNick },
    { label: jLang('finalAction.warning'), value: JudgementFinalPunishmentType.Warning },
    { label: jLang('finalAction.overwatch'), value: JudgementFinalPunishmentType.Overwatch },
];

const TIMED_PUNISHMENTS = new Set<JudgementFinalPunishmentType>([
    JudgementFinalPunishmentType.Ban,
    JudgementFinalPunishmentType.Hack,
    JudgementFinalPunishmentType.Mute,
    JudgementFinalPunishmentType.FreezeScoreTop,
]);

const readActionCache = (): Record<string, CachedAction> => {
    if (typeof window === 'undefined') return {};
    try {
        const raw = window.localStorage.getItem(CACHE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw) as Record<string, CachedAction>;
        const now = Date.now();
        return Object.fromEntries(
            Object.entries(parsed).filter(
                ([, value]) => value?.savedAt && now - value.savedAt <= CACHE_TTL_MS
            )
        );
    } catch {
        return {};
    }
};

const writeActionCache = (cache: Record<string, CachedAction>) => {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch {
        // Local cache is only a convenience; ignore storage failures.
    }
};

const cacheRemovedAction = (action?: JudgementFinalActionRequest) => {
    const ecid = action?.ecid?.trim();
    if (!ecid) return;
    const cache = readActionCache();
    cache[ecid] = { savedAt: Date.now(), action: { ...action, ecid } };
    writeActionCache(cache);
};

const getCachedAction = (ecid: string): JudgementFinalActionRequest | null => {
    const cached = readActionCache()[ecid.trim()];
    return cached?.action || null;
};

const formatChinaTime = (date = new Date()): string => {
    const parts = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).formatToParts(date);
    const get = (type: string) => parts.find(part => part.type === type)?.value || '00';
    return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
};

const parseTimeInput = (input: string): number | null => {
    const inputStr = input.toLowerCase().trim();
    const match = inputStr.match(/^(\d+(?:\.\d+)?)(y|m|d)$/);
    if (!match) return null;
    const value = Number.parseFloat(match[1]);
    switch (match[2]) {
        case 'y':
            return Math.round(value * 365 * 24);
        case 'm':
            return Math.round(value * 30 * 24);
        case 'd':
            return Math.round(value * 24);
        default:
            return null;
    }
};

const plainText = (value?: string | number | null, fallback = '') => {
    const text = value == null ? '' : String(value).trim();
    return text || fallback;
};

const getPunishmentLabel = (type?: JudgementFinalPunishmentType | null): string =>
    PUNISHMENT_OPTIONS.find(option => option.value === type)?.label || '';

const isTimedPunishment = (type?: JudgementFinalPunishmentType | null): boolean =>
    Boolean(type && TIMED_PUNISHMENTS.has(type));

const formatSummary = (action?: JudgementFinalActionRequest): string => {
    if (!action?.punishmentType) {
        return action?.releaseExisting ? jLang('finalAction.noPunishment') : '';
    }
    if (action.punishmentType === JudgementFinalPunishmentType.None) {
        return jLang('finalAction.noPunishment');
    }
    const label = getPunishmentLabel(action.punishmentType);
    const hours = isTimedPunishment(action.punishmentType) ? ` ${action.hours || '__'}h` : '';
    const reason = action.reason?.trim() ? `(${action.reason.trim()})` : '';
    return `${label}${hours}${reason}`;
};

const getActionDurationText = (action: JudgementFinalActionRequest): string => {
    if (!isTimedPunishment(action.punishmentType)) return '';
    return action.hours
        ? `${action.hours}${jLang('finalAction.hourUnit')}`
        : jLang('finalAction.durationPlaceholder');
};

const getActionEndTimeText = (action: JudgementFinalActionRequest): string => {
    if (!isTimedPunishment(action.punishmentType)) return '';
    if (!action.hours) return ` ${jLang('finalAction.endTimePlaceholder')}`;
    return ` ${jLang('finalAction.endTimePrefix')}${formatChinaTime(
        new Date(Date.now() + action.hours * 60 * 60 * 1000)
    )}`;
};

const buildActionSentence = (
    action: JudgementFinalActionRequest,
    params: {
        first: boolean;
        startTime: string;
    }
): string => {
    const type = action.punishmentType || JudgementFinalPunishmentType.None;
    const targetText = params.first
        ? jLang('finalAction.defendantRole')
        : plainText(action.ecid, 'ECID');
    const reason = plainText(action.reason, jLang('finalAction.reasonPlaceholder'));
    if (type === JudgementFinalPunishmentType.None) {
        const noPunishText = params.first
            ? jLang('finalAction.noPunishmentDefendant')
            : jLang('finalAction.noPunishmentOther', { target: targetText });
        return jLang('finalAction.noPunishmentSentence', {
            reason,
            targetAction: noPunishText,
        });
    }

    const punishmentType = plainText(
        getPunishmentLabel(type),
        jLang('finalAction.punishmentTypePlaceholder')
    );
    const duration = getActionDurationText(action);
    const durationText = duration ? ` ${duration}` : '';
    const endTime = getActionEndTimeText(action);
    return jLang('finalAction.punishmentSentence', {
        reason,
        target: targetText,
        punishmentType,
        duration: durationText,
        startTime: params.startTime,
        endTime,
    });
};

const buildProcessingConclusion = (actions: JudgementFinalActionRequest[]): string => {
    const normalizedActions = actions.length
        ? actions
        : [{ ecid: '', punishmentType: JudgementFinalPunishmentType.None }];
    const startTime = formatChinaTime();
    const [firstAction, ...otherActions] = normalizedActions;
    const firstSentence = buildActionSentence(firstAction, {
        first: true,
        startTime,
    });
    const firstAdjustment = firstAction.releaseExisting
        ? `\n${jLang('finalAction.adjustment', {
              mode:
                  firstAction.punishmentType === JudgementFinalPunishmentType.None
                      ? jLang('finalAction.adjustmentRevoke')
                      : jLang('finalAction.adjustmentChange'),
          })}`
        : '';
    const otherBlocks = otherActions
        .filter(action => action.ecid?.trim())
        .map(action => {
            const adjustment = action.releaseExisting
                ? `\n${jLang('finalAction.adjustment', {
                      mode:
                          action.punishmentType === JudgementFinalPunishmentType.None
                              ? jLang('finalAction.adjustmentRevoke')
                              : jLang('finalAction.adjustmentChange'),
                  })}`
                : '';
            return `${buildActionSentence(action, {
                first: false,
                startTime,
            })}${adjustment}`;
        });

    if (otherBlocks.length === 0) return `${firstSentence}${firstAdjustment}`;
    return `${firstSentence}${firstAdjustment}\n\n${jLang('finalAction.supplementTitle')}\n${otherBlocks.join('\n\n')}`;
};

const getVerdictTemplate = (resultStatus: string, conclusion: string): string => {
    const templates: Record<string, string> = {
        VIOLATION_CONFIRMED: jLang('finalAction.templateViolation', { conclusion }),
        NO_VIOLATION: jLang('finalAction.templateNoViolation', { conclusion }),
        INSUFFICIENT_EVIDENCE: jLang('finalAction.templateInsufficientEvidence', {
            conclusion,
        }),
        PARTIALLY_ESTABLISHED: jLang('finalAction.templatePartial', { conclusion }),
    };
    return templates[resultStatus] || templates.VIOLATION_CONFIRMED;
};

const updateActionsAt = (
    actions: JudgementFinalActionRequest[],
    index: number,
    next: JudgementFinalActionRequest
): JudgementFinalActionRequest[] => {
    const updated = [...actions];
    updated[index] = next;
    return updated;
};

const JudgementFinalizationForm: React.FC<JudgementFinalizationFormProps> = ({
    form,
    caseInfo,
    punishmentTemplates = [],
    disabled,
    submitting,
    submitText = jLang('preview.finalizeButton'),
    onFinish,
}) => {
    const { message: messageApi } = App.useApp();
    const [punishmentForm] = Form.useForm<JudgementFinalActionRequest>();
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [selectedTemplateId, setSelectedTemplateId] = useState<string>();
    const lastConclusionRef = useRef('');
    const finalActions = (Form.useWatch('finalActions', form) ||
        []) as JudgementFinalActionRequest[];
    const editingAction = editingIndex == null ? null : finalActions[editingIndex];
    const editingType = Form.useWatch('punishmentType', punishmentForm);
    const editingTimed = isTimedPunishment(editingType);
    const defendantEcid = caseInfo.defendantEcid || '';

    const ensureDefendantAction = useCallback(() => {
        if (!defendantEcid) return;
        const current = (form.getFieldValue('finalActions') || []) as JudgementFinalActionRequest[];
        const first = current[0] || {};
        if (first.ecid === defendantEcid && current.length > 0) return;
        form.setFieldValue('finalActions', [
            {
                ...first,
                ecid: defendantEcid,
                releaseExisting: first.releaseExisting ?? false,
            },
            ...current.slice(1),
        ]);
    }, [defendantEcid, form]);

    useEffect(() => {
        ensureDefendantAction();
    }, [ensureDefendantAction]);

    const syncConclusion = useCallback(
        (actionsOverride?: JudgementFinalActionRequest[]) => {
            const actions =
                actionsOverride ||
                ((form.getFieldValue('finalActions') || []) as JudgementFinalActionRequest[]);
            const nextConclusion = buildProcessingConclusion(actions);
            const current = String(form.getFieldValue('finalVerdict') || '');
            const previous = lastConclusionRef.current;
            let nextText = current;
            if (previous && current.includes(previous)) {
                nextText = current.replace(previous, nextConclusion);
            } else if (!current.trim()) {
                const resultStatus = String(
                    form.getFieldValue('resultStatus') || 'VIOLATION_CONFIRMED'
                );
                nextText = getVerdictTemplate(resultStatus, nextConclusion);
            } else {
                nextText = `${current.trimEnd()}\n${nextConclusion}`;
            }
            lastConclusionRef.current = nextConclusion;
            form.setFieldValue('finalVerdict', nextText);
        },
        [form]
    );

    const handleResultChange = (value: string) => {
        ensureDefendantAction();
        const actions = (form.getFieldValue('finalActions') || []) as JudgementFinalActionRequest[];
        const conclusion = buildProcessingConclusion(actions);
        lastConclusionRef.current = conclusion;
        form.setFieldValue('finalVerdict', getVerdictTemplate(value, conclusion));
    };

    const addPenaltyPreset = (ecid?: string | null, item = ReputationPenaltyItem.Loser) => {
        const current = form.getFieldValue('penalties') || [];
        form.setFieldValue('penalties', [...current, { ecid: ecid || '', item }]);
    };

    const openActionModal = (index: number) => {
        ensureDefendantAction();
        const action =
            ((form.getFieldValue('finalActions') || []) as JudgementFinalActionRequest[])[index] ||
            {};
        const fallbackType = action.punishmentType || JudgementFinalPunishmentType.None;
        punishmentForm.setFieldsValue({
            ...action,
            ecid: index === 0 ? defendantEcid : action.ecid || '',
            punishmentType: fallbackType,
        });
        setSelectedTemplateId(undefined);
        setEditingIndex(index);
    };

    const closeActionModal = () => {
        setEditingIndex(null);
        setSelectedTemplateId(undefined);
        punishmentForm.resetFields();
    };

    const applyPunishmentTemplate = (templateId: string) => {
        const template = punishmentTemplates.find(item => item.id === templateId);
        setSelectedTemplateId(templateId);
        if (!template) return;
        punishmentForm.setFieldsValue({
            punishmentType: template.punishmentType,
            hours: isTimedPunishment(template.punishmentType) ? template.hours : undefined,
            reason: template.reason,
        });
    };

    const handleModalTypeChange = (value: JudgementFinalPunishmentType) => {
        if (value === JudgementFinalPunishmentType.Hack) {
            const currentReason = punishmentForm.getFieldValue('reason');
            punishmentForm.setFieldsValue({
                hours: DEFAULT_HACK_HOURS,
                reason: currentReason || jLang('finalAction.defaultHackReason'),
            });
            return;
        }
        if (!isTimedPunishment(value)) {
            punishmentForm.setFieldValue('hours', undefined);
        }
    };

    const handleTimeInputChange = (value: string | number | null) => {
        if (typeof value !== 'string') return;
        const parsed = parseTimeInput(value);
        if (parsed == null) return;
        punishmentForm.setFieldValue('hours', parsed);
        messageApi.success(
            jLang('finalAction.timeConverted', {
                original: value,
                hours: parsed,
            })
        );
    };

    const completeAction = async () => {
        const values = await punishmentForm.validateFields();
        if (editingIndex == null) return;
        const actions = (form.getFieldValue('finalActions') || []) as JudgementFinalActionRequest[];
        const previous = actions[editingIndex] || {};
        const nextAction: JudgementFinalActionRequest = {
            ...previous,
            ...values,
            ecid: editingIndex === 0 ? defendantEcid : values.ecid.trim(),
            punishmentType: values.punishmentType || JudgementFinalPunishmentType.None,
            hours: isTimedPunishment(values.punishmentType) ? Number(values.hours) : undefined,
            reason: values.reason?.trim(),
            releaseExisting: previous.releaseExisting ?? false,
        };
        const updatedActions = updateActionsAt(actions, editingIndex, nextAction);
        form.setFieldValue('finalActions', updatedActions);
        syncConclusion(updatedActions);
        closeActionModal();
    };

    const handleReleaseExistingChange = (index: number, checked: boolean) => {
        const actions = (form.getFieldValue('finalActions') || []) as JudgementFinalActionRequest[];
        const current = actions[index] || {};
        const updated = updateActionsAt(actions, index, {
            ...current,
            punishmentType: current.punishmentType || JudgementFinalPunishmentType.None,
            reason:
                checked && !current.reason
                    ? jLang('finalAction.defaultReleaseReason')
                    : current.reason,
            releaseExisting: checked,
        });
        form.setFieldValue('finalActions', updated);
        syncConclusion(updated);
    };

    const restoreCachedAction = (index: number, ecid: string) => {
        const trimmed = ecid.trim();
        if (!trimmed) return;
        const cached = getCachedAction(trimmed);
        if (!cached) return;
        const actions = (form.getFieldValue('finalActions') || []) as JudgementFinalActionRequest[];
        const updated = updateActionsAt(actions, index, { ...cached, ecid: trimmed });
        form.setFieldValue('finalActions', updated);
        syncConclusion(updated);
        messageApi.success(jLang('finalAction.cacheRestored'));
    };

    const removeActionRow = (remove: (index: number | number[]) => void, index: number) => {
        const actions = (form.getFieldValue('finalActions') || []) as JudgementFinalActionRequest[];
        cacheRemovedAction(actions[index]);
        remove(index);
        window.setTimeout(() => syncConclusion(), 0);
    };

    const modalTitle = useMemo(() => {
        const ecid = editingIndex === 0 ? defendantEcid : editingAction?.ecid;
        return ecid
            ? `${jLang('finalAction.modalTitle')} - ${ecid}`
            : jLang('finalAction.modalTitle');
    }, [defendantEcid, editingAction?.ecid, editingIndex]);

    return (
        <>
            <Form
                form={form}
                layout="vertical"
                onFinish={onFinish}
                initialValues={{ penalties: [], finalActions: [] }}
                disabled={disabled}
            >
                <Form.Item
                    name="resultStatus"
                    label={jLang('preview.resultStatus')}
                    rules={[{ required: true }]}
                >
                    <Select options={RESULT_OPTIONS} onChange={handleResultChange} />
                </Form.Item>

                <Form.List name="finalActions">
                    {(fields, { add, remove }) => (
                        <Space
                            direction="vertical"
                            size={10}
                            style={{ width: '100%', marginBottom: 14 }}
                        >
                            <Row align="middle" justify="space-between" gutter={8}>
                                <Col>
                                    <Text strong>{jLang('finalAction.resultTitle')}</Text>
                                </Col>
                                <Col>
                                    <Tooltip title={jLang('finalAction.addAction')}>
                                        <Button
                                            size="small"
                                            icon={<PlusOutlined />}
                                            onClick={() => add({ releaseExisting: false })}
                                        />
                                    </Tooltip>
                                </Col>
                            </Row>
                            {fields.map((field, displayIndex) => {
                                const action = finalActions[field.name] || {};
                                const summary = formatSummary(action);
                                const selectWidth = Math.min(
                                    360,
                                    Math.max(
                                        180,
                                        (summary || jLang('finalAction.emptyAction')).length * 14 +
                                            56
                                    )
                                );
                                const isFirstRow = displayIndex === 0;
                                return (
                                    <div
                                        key={field.key}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            flexWrap: 'wrap',
                                            gap: 8,
                                        }}
                                    >
                                        <Form.Item
                                            name={[field.name, 'punishmentType']}
                                            hidden
                                            preserve
                                        >
                                            <Input />
                                        </Form.Item>
                                        <Form.Item name={[field.name, 'hours']} hidden preserve>
                                            <Input />
                                        </Form.Item>
                                        <Form.Item name={[field.name, 'reason']} hidden preserve>
                                            <Input />
                                        </Form.Item>
                                        <div
                                            style={{
                                                flex: isFirstRow ? '0 0 auto' : '0 0 160px',
                                                minWidth: isFirstRow ? 84 : 160,
                                            }}
                                        >
                                            {isFirstRow ? (
                                                <>
                                                    <Form.Item
                                                        {...field}
                                                        name={[field.name, 'ecid']}
                                                        hidden
                                                        rules={[{ required: true }]}
                                                    >
                                                        <Input />
                                                    </Form.Item>
                                                    <Text code>{defendantEcid || '-'}</Text>
                                                </>
                                            ) : (
                                                <Form.Item
                                                    {...field}
                                                    name={[field.name, 'ecid']}
                                                    rules={[{ required: true, message: 'ECID' }]}
                                                    style={{ marginBottom: 0 }}
                                                >
                                                    <Input
                                                        placeholder="ECID"
                                                        onBlur={event =>
                                                            restoreCachedAction(
                                                                field.name,
                                                                event.target.value
                                                            )
                                                        }
                                                    />
                                                </Form.Item>
                                            )}
                                        </div>
                                        <div
                                            style={{
                                                flex: '0 0 auto',
                                                maxWidth: 360,
                                            }}
                                        >
                                            <Select
                                                value={summary || undefined}
                                                placeholder={jLang('finalAction.emptyAction')}
                                                open={false}
                                                options={
                                                    summary
                                                        ? [{ label: summary, value: summary }]
                                                        : []
                                                }
                                                onMouseDown={event => {
                                                    event.preventDefault();
                                                    if (!disabled) openActionModal(field.name);
                                                }}
                                                style={{
                                                    width: selectWidth,
                                                    maxWidth: '100%',
                                                }}
                                            />
                                        </div>
                                        <div style={{ flex: '0 0 auto' }}>
                                            <Form.Item
                                                {...field}
                                                name={[field.name, 'releaseExisting']}
                                                valuePropName="checked"
                                                style={{ marginBottom: 0 }}
                                            >
                                                <Checkbox
                                                    onChange={event =>
                                                        handleReleaseExistingChange(
                                                            field.name,
                                                            event.target.checked
                                                        )
                                                    }
                                                >
                                                    {jLang('finalAction.releaseExisting')}
                                                </Checkbox>
                                            </Form.Item>
                                        </div>
                                        <div style={{ flex: '0 0 32px' }}>
                                            {!isFirstRow && (
                                                <Tooltip title={jLang('finalAction.deleteAction')}>
                                                    <Button
                                                        danger
                                                        type="text"
                                                        icon={<DeleteOutlined />}
                                                        onClick={() =>
                                                            removeActionRow(remove, field.name)
                                                        }
                                                    />
                                                </Tooltip>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </Space>
                    )}
                </Form.List>

                <Form.Item
                    name="finalVerdict"
                    label={jLang('preview.finalVerdict')}
                    rules={[{ required: true }]}
                >
                    <Input.TextArea
                        rows={7}
                        placeholder={jLang('preview.finalVerdictPlaceholder')}
                    />
                </Form.Item>

                <Space wrap style={{ marginBottom: 12 }}>
                    <Button onClick={() => addPenaltyPreset(caseInfo.defendantEcid)}>
                        {jLang('preview.addDefendantLoserPenalty')}
                    </Button>
                    <Button onClick={() => addPenaltyPreset(caseInfo.plaintiffEcid)}>
                        {jLang('preview.addPlaintiffLoserPenalty')}
                    </Button>
                    <Button
                        onClick={() =>
                            addPenaltyPreset(caseInfo.defendantEcid, ReputationPenaltyItem.Absence)
                        }
                    >
                        {jLang('preview.addAbsencePenalty')}
                    </Button>
                </Space>
                <Form.List name="penalties">
                    {(fields, { add, remove }) => (
                        <Space direction="vertical" style={{ width: '100%' }}>
                            {fields.map(field => (
                                <Row gutter={8} key={field.key} align="middle">
                                    <Col xs={24} md={7}>
                                        <Form.Item
                                            {...field}
                                            name={[field.name, 'ecid']}
                                            rules={[{ required: true }]}
                                        >
                                            <Input placeholder="ECID" />
                                        </Form.Item>
                                    </Col>
                                    <Col xs={24} md={7}>
                                        <Form.Item
                                            {...field}
                                            name={[field.name, 'item']}
                                            rules={[{ required: true }]}
                                        >
                                            <Select
                                                options={Object.values(ReputationPenaltyItem).map(
                                                    item => ({
                                                        label: PENALTY_TEXT[item],
                                                        value: item,
                                                    })
                                                )}
                                            />
                                        </Form.Item>
                                    </Col>
                                    <Col xs={24} md={8}>
                                        <Form.Item {...field} name={[field.name, 'reason']}>
                                            <Input
                                                placeholder={jLang(
                                                    'preview.penaltyReasonPlaceholder'
                                                )}
                                            />
                                        </Form.Item>
                                    </Col>
                                    <Col xs={24} md={2}>
                                        <Button onClick={() => remove(field.name)}>
                                            {jLang('preview.remove')}
                                        </Button>
                                    </Col>
                                </Row>
                            ))}
                            <Button onClick={() => add()}>{jLang('preview.addPenalty')}</Button>
                        </Space>
                    )}
                </Form.List>
                <Space style={{ marginTop: 16 }}>
                    <Button
                        type="primary"
                        loading={submitting}
                        htmlType="submit"
                        disabled={disabled}
                    >
                        {submitText}
                    </Button>
                </Space>
            </Form>

            <ResponsiveModal
                size="standard"
                title={modalTitle}
                open={editingIndex !== null}
                onCancel={closeActionModal}
                onOk={completeAction}
                okText={jLang('finalAction.completeDraft')}
                cancelText={gLang('cancel')}
            >
                <Form
                    preserve={false}
                    form={punishmentForm}
                    layout="vertical"
                    initialValues={{ punishmentType: JudgementFinalPunishmentType.None }}
                >
                    <Form.Item
                        name="ecid"
                        label="ECID"
                        rules={[{ required: true, message: 'ECID' }]}
                    >
                        <Input disabled={editingIndex === 0} placeholder="ECID" />
                    </Form.Item>
                    {punishmentTemplates.length > 0 && (
                        <Form.Item
                            label={jLang('finalAction.punishmentTemplate')}
                            extra={jLang('finalAction.punishmentTemplateHint')}
                        >
                            <Select
                                allowClear
                                value={selectedTemplateId}
                                placeholder={jLang('finalAction.punishmentTemplatePlaceholder')}
                                options={punishmentTemplates.map(template => ({
                                    value: template.id,
                                    label: template.label,
                                }))}
                                onChange={value => {
                                    if (value) {
                                        applyPunishmentTemplate(value);
                                    } else {
                                        setSelectedTemplateId(undefined);
                                    }
                                }}
                            />
                        </Form.Item>
                    )}
                    {editingTimed && (
                        <Form.Item
                            name="hours"
                            label={jLang('finalAction.hours')}
                            rules={[
                                { required: true, message: jLang('finalAction.hoursRequired') },
                            ]}
                            extra={jLang('finalAction.timeInputHint')}
                        >
                            <InputNumber
                                min={1}
                                stringMode
                                style={{ width: '100%' }}
                                suffix={jLang('finalAction.hourUnit')}
                                onPressEnter={event =>
                                    handleTimeInputChange((event.target as HTMLInputElement).value)
                                }
                                onBlur={event => handleTimeInputChange(event.target.value)}
                                onChange={value => {
                                    if (typeof value === 'string' && /\d+[ymd]$/i.test(value)) {
                                        handleTimeInputChange(value);
                                    }
                                }}
                            />
                        </Form.Item>
                    )}
                    <Form.Item
                        name="punishmentType"
                        label={jLang('finalAction.punishmentType')}
                        rules={[
                            {
                                required: true,
                                message: jLang('finalAction.punishmentTypeRequired'),
                            },
                        ]}
                    >
                        <Select options={PUNISHMENT_OPTIONS} onChange={handleModalTypeChange} />
                    </Form.Item>
                    <Form.Item
                        name="reason"
                        label={jLang('finalAction.reason')}
                        rules={[{ required: true, message: jLang('finalAction.reasonRequired') }]}
                    >
                        <Input.TextArea rows={3} maxLength={200} showCount />
                    </Form.Item>
                </Form>
            </ResponsiveModal>
        </>
    );
};

export default JudgementFinalizationForm;
