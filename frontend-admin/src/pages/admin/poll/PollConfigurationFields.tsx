import React, { useCallback, useEffect, useState } from 'react';
import { App, Button, Col, Form, Input, InputNumber, Row, Select, Space, Typography } from 'antd';
import { DeleteOutlined, PlusOutlined, SaveOutlined } from '@ant-design/icons';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import {
    POLL_RESULT_VISIBILITIES,
    POLL_WEIGHT_EVENT_TYPES,
    PollConfigurationInput,
    PollWeightEventType,
    PollWeightRuleInput,
} from '@ecuc/shared/types/poll.types';
import {
    deleteLocalWeightRulePreset,
    listAllWeightRulePresets,
    saveLocalWeightRulePreset,
    stripWeightRuleIds,
    WeightRulePreset,
} from './weightRulePresets';
import { ResponsiveModal } from '@common/components/Overlay';

type NamePath = Array<string | number>;

export const DEFAULT_POLL_CONFIGURATION: PollConfigurationInput = {
    options: [
        { title: '', description: '' },
        { title: '', description: '' },
    ],
    voteMode: 'SINGLE',
    maxSelections: 1,
    resultVisibility: 'AFTER_VOTE',
    endsAt: null,
    weightRules: [],
};

const eventLabel = (eventType: PollWeightEventType): string =>
    gLang(`poll.admin.weightEvent.${eventType}`);

const defaultEventName = (eventType: PollWeightEventType): string => {
    if (eventType === 'LEVEL') return gLang('poll.admin.weightEventName.level');
    if (eventType === 'VIP_LEVEL') return gLang('poll.admin.weightEventName.vipLevel');
    if (eventType === 'REGISTERED_AT') return gLang('poll.admin.weightEventName.registeredAt');
    if (eventType === 'REPUTATION') return gLang('poll.admin.weightEventName.reputation');
    if (eventType === 'PUNISHMENT') return gLang('poll.admin.weightEventName.punishment');
    return '';
};

const sectionTitleStyle: React.CSSProperties = { margin: 0 };
const sectionHintStyle: React.CSSProperties = {
    margin: '4px 0 12px',
    fontSize: 'var(--ec-font-sm)',
    wordBreak: 'break-word',
};
/** 包住 antd Row，避免 gutter 负边距撑出横向滚动条 */
const gridWrapStyle: React.CSSProperties = {
    width: '100%',
    maxWidth: '100%',
    overflow: 'hidden',
};
const cardStyle: React.CSSProperties = {
    padding: 12,
    border: '1px solid var(--ant-color-border-secondary)',
    borderRadius: 8,
    background: 'var(--ant-color-fill-quaternary, rgba(0,0,0,0.02))',
    maxWidth: '100%',
    overflow: 'hidden',
    boxSizing: 'border-box',
};
const fullWidthControlStyle: React.CSSProperties = {
    width: '100%',
    maxWidth: '100%',
    minWidth: 0,
};

/** 简易横向布局 */
const FlexRow: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({
    children,
    style,
}) => (
    <div
        style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            width: '100%',
            ...style,
        }}
    >
        {children}
    </div>
);

interface WeightRuleCardProps {
    fieldName: number;
    index: number;
    prefix: NamePath;
    games: string[];
    onRemove: () => void;
    onUpdateType: (eventType: PollWeightEventType) => void;
}

const WeightRuleCard: React.FC<WeightRuleCardProps> = ({
    fieldName,
    index,
    prefix,
    games,
    onRemove,
    onUpdateType,
}) => {
    const form = Form.useFormInstance();
    const eventType = Form.useWatch([...prefix, 'weightRules', fieldName, 'eventType'], form) as
        PollWeightEventType | undefined;
    const booleanEvent = eventType === 'PUNISHMENT' || eventType === 'GAMELOG';
    const dynamic = eventType === 'GAMELOG' || eventType === 'MERCHANDISE' || eventType === 'TASK';
    const eventNamePath = [...prefix, 'weightRules', fieldName, 'eventName'];

    return (
        <div style={cardStyle}>
            <FlexRow style={{ marginBottom: 8, justifyContent: 'space-between' }}>
                <Typography.Text strong>
                    {gLang('poll.admin.weightRuleIndex', { index: index + 1 })}
                </Typography.Text>
                <Button
                    danger
                    type="text"
                    size="small"
                    icon={<DeleteOutlined />}
                    aria-label={gLang('poll.admin.removeWeightRule')}
                    onClick={onRemove}
                >
                    {gLang('poll.admin.removeWeightRule')}
                </Button>
            </FlexRow>
            <Form.Item name={[fieldName, 'id']} hidden>
                <InputNumber />
            </Form.Item>
            <Typography.Text
                type="secondary"
                style={{ display: 'block', marginBottom: 8, fontSize: 'var(--ec-font-xs)' }}
            >
                {gLang('poll.admin.weightRuleCondition')}
            </Typography.Text>
            <div style={gridWrapStyle}>
                <Row gutter={[12, 0]}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name={[fieldName, 'eventType']}
                            label={gLang('poll.admin.weightEventType')}
                            rules={[{ required: true }]}
                        >
                            <Select
                                style={fullWidthControlStyle}
                                options={POLL_WEIGHT_EVENT_TYPES.map(value => ({
                                    value,
                                    label: eventLabel(value),
                                }))}
                                onChange={value => onUpdateType(value)}
                            />
                        </Form.Item>
                    </Col>
                    {dynamic && (
                        <Col xs={24} sm={12}>
                            <Form.Item
                                name={[fieldName, 'eventKey']}
                                label={gLang('poll.admin.weightEventKey')}
                                rules={[{ required: true }]}
                            >
                                {eventType === 'GAMELOG' ? (
                                    <Select
                                        showSearch
                                        style={fullWidthControlStyle}
                                        options={games.map(game => ({
                                            value: game,
                                            label: game,
                                        }))}
                                        onChange={game =>
                                            form.setFieldValue(
                                                eventNamePath,
                                                gLang('poll.admin.gamelogEventName', { game })
                                            )
                                        }
                                    />
                                ) : (
                                    <Input
                                        style={fullWidthControlStyle}
                                        placeholder={gLang('poll.admin.weightEventKeyPlaceholder')}
                                    />
                                )}
                            </Form.Item>
                        </Col>
                    )}
                    <Col xs={12} sm={12}>
                        <Form.Item
                            name={[fieldName, 'operator']}
                            label={gLang('poll.admin.weightOperator')}
                            rules={[{ required: true }]}
                        >
                            <Select
                                style={fullWidthControlStyle}
                                options={
                                    booleanEvent
                                        ? [
                                              {
                                                  value: 'HAS',
                                                  label: gLang('poll.admin.operatorHAS'),
                                              },
                                              {
                                                  value: 'NOT_HAS',
                                                  label: gLang('poll.admin.operatorNOT_HAS'),
                                              },
                                          ]
                                        : [
                                              { value: 'GTE', label: '≥' },
                                              { value: 'LTE', label: '≤' },
                                          ]
                                }
                            />
                        </Form.Item>
                    </Col>
                    {!booleanEvent && (
                        <Col xs={12} sm={12}>
                            <Form.Item
                                name={[fieldName, 'comparisonValue']}
                                label={gLang('poll.admin.weightComparison')}
                                rules={[{ required: true }]}
                            >
                                <Input
                                    style={fullWidthControlStyle}
                                    type={eventType === 'REGISTERED_AT' ? 'date' : 'number'}
                                />
                            </Form.Item>
                        </Col>
                    )}
                </Row>
            </div>
            <Typography.Text
                type="secondary"
                style={{ display: 'block', marginBottom: 8, fontSize: 'var(--ec-font-xs)' }}
            >
                {gLang('poll.admin.weightRuleEffect')}
            </Typography.Text>
            <div style={gridWrapStyle}>
                <Row gutter={[12, 0]}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name={[fieldName, 'multiplierExpression']}
                            label={gLang('poll.admin.weightMultiplier')}
                            rules={[{ required: true }]}
                            extra={gLang('poll.admin.weightMultiplierHint')}
                            style={{ marginBottom: 8 }}
                        >
                            <Input
                                style={fullWidthControlStyle}
                                placeholder={gLang('poll.admin.weightMultiplierPlaceholder')}
                            />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name={[fieldName, 'eventName']}
                            label={gLang('poll.admin.weightEventNameLabel')}
                            rules={[{ required: true }]}
                            extra={gLang('poll.admin.weightEventNameHint')}
                            style={{ marginBottom: 0 }}
                        >
                            <Input style={fullWidthControlStyle} maxLength={128} />
                        </Form.Item>
                    </Col>
                </Row>
            </div>
        </div>
    );
};

const PollConfigurationFields: React.FC<{ prefix?: NamePath }> = ({ prefix = [] }) => {
    const form = Form.useFormInstance();
    const { message: messageApi } = App.useApp();
    const [games, setGames] = useState<string[]>([]);
    const [presets, setPresets] = useState<WeightRulePreset[]>(() => listAllWeightRulePresets());
    const [selectedPresetId, setSelectedPresetId] = useState<string | undefined>(
        'builtin-preset-1'
    );
    const [saveModalOpen, setSaveModalOpen] = useState(false);
    const [presetName, setPresetName] = useState('');
    const path = (name: string): NamePath => [...prefix, name];
    const voteMode = Form.useWatch(path('voteMode'), form);
    const isMultiple = voteMode === 'MULTIPLE';
    const selectedPreset = presets.find(preset => preset.id === selectedPresetId);

    const refreshPresets = useCallback(() => {
        setPresets(listAllWeightRulePresets());
    }, []);

    useEffect(() => {
        fetchData<{ games?: string[] }>({
            url: '/feedback/poll/weight-events',
            method: 'GET',
            setData: data => setGames(data?.games ?? []),
        }).catch(() => setGames([]));
    }, []);

    const updateRuleType = (fieldName: number, eventType: PollWeightEventType) => {
        const base = [...prefix, 'weightRules', fieldName];
        const booleanEvent = eventType === 'PUNISHMENT' || eventType === 'GAMELOG';
        form.setFieldValue([...base, 'eventType'], eventType);
        form.setFieldValue([...base, 'operator'], booleanEvent ? 'HAS' : 'GTE');
        form.setFieldValue([...base, 'comparisonValue'], booleanEvent ? null : '0');
        form.setFieldValue([...base, 'eventKey'], null);
        form.setFieldValue([...base, 'eventName'], defaultEventName(eventType));
    };

    const applySelectedPreset = () => {
        if (!selectedPreset) {
            messageApi.warning(gLang('poll.admin.weightPresetSelectFirst'));
            return;
        }
        form.setFieldValue(path('weightRules'), stripWeightRuleIds(selectedPreset.rules));
        messageApi.success(gLang('poll.admin.weightPresetApplied'));
    };

    const openSavePresetModal = () => {
        const currentRules = (form.getFieldValue(path('weightRules')) ??
            []) as PollWeightRuleInput[];
        if (!currentRules.length) {
            messageApi.warning(gLang('poll.admin.weightPresetEmpty'));
            return;
        }
        setPresetName('');
        setSaveModalOpen(true);
    };

    const confirmSavePreset = () => {
        const name = presetName.trim();
        if (!name) {
            messageApi.warning(gLang('poll.admin.weightPresetNameRequired'));
            return;
        }
        const currentRules = (form.getFieldValue(path('weightRules')) ??
            []) as PollWeightRuleInput[];
        if (!currentRules.length) {
            messageApi.warning(gLang('poll.admin.weightPresetEmpty'));
            return;
        }
        const saved = saveLocalWeightRulePreset(name, currentRules);
        refreshPresets();
        setSelectedPresetId(saved.id);
        setSaveModalOpen(false);
        messageApi.success(gLang('poll.admin.weightPresetSaved'));
    };

    const removeSelectedLocalPreset = () => {
        if (!selectedPreset) {
            messageApi.warning(gLang('poll.admin.weightPresetSelectFirst'));
            return;
        }
        if (selectedPreset.builtin) {
            messageApi.warning(gLang('poll.admin.weightPresetCannotDeleteBuiltin'));
            return;
        }
        deleteLocalWeightRulePreset(selectedPreset.id);
        refreshPresets();
        setSelectedPresetId('builtin-preset-1');
        messageApi.success(gLang('poll.admin.weightPresetDeleted'));
    };

    return (
        <>
            <Space
                direction="vertical"
                size={24}
                style={{ width: '100%', maxWidth: '100%', overflow: 'hidden' }}
            >
                {/* 基础设置 */}
                <div style={{ width: '100%', maxWidth: '100%', overflow: 'hidden' }}>
                    <Typography.Title level={5} style={sectionTitleStyle}>
                        {gLang('poll.admin.basics')}
                    </Typography.Title>
                    <Typography.Paragraph type="secondary" style={sectionHintStyle}>
                        {gLang('poll.admin.basicsHint')}
                    </Typography.Paragraph>
                    <div style={gridWrapStyle}>
                        <Row gutter={[16, 0]}>
                            <Col xs={24} sm={12}>
                                <Form.Item
                                    name={path('voteMode')}
                                    label={gLang('poll.admin.voteMode')}
                                    rules={[{ required: true }]}
                                    extra={gLang('poll.admin.voteModeHint')}
                                >
                                    <Select
                                        style={fullWidthControlStyle}
                                        options={[
                                            { value: 'SINGLE', label: gLang('poll.admin.single') },
                                            {
                                                value: 'MULTIPLE',
                                                label: gLang('poll.admin.multiple'),
                                            },
                                        ]}
                                    />
                                </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                                <Form.Item
                                    name={path('maxSelections')}
                                    label={gLang('poll.admin.maxSelections')}
                                    extra={
                                        isMultiple
                                            ? gLang('poll.admin.maxSelectionsHint')
                                            : gLang('poll.admin.maxSelectionsSingleHint')
                                    }
                                >
                                    <InputNumber
                                        min={1}
                                        max={8}
                                        disabled={!isMultiple}
                                        style={fullWidthControlStyle}
                                    />
                                </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                                <Form.Item
                                    name={path('resultVisibility')}
                                    label={gLang('poll.admin.visibility')}
                                    rules={[{ required: true }]}
                                    extra={gLang('poll.admin.visibilityHint')}
                                >
                                    <Select
                                        style={fullWidthControlStyle}
                                        options={POLL_RESULT_VISIBILITIES.map(value => ({
                                            value,
                                            label: gLang(`poll.admin.visibility${value}`),
                                        }))}
                                    />
                                </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                                <Form.Item
                                    name={path('endsAt')}
                                    label={gLang('poll.admin.endsAt')}
                                    extra={gLang('poll.admin.endsAtHint')}
                                >
                                    <Input type="datetime-local" style={fullWidthControlStyle} />
                                </Form.Item>
                            </Col>
                        </Row>
                    </div>
                </div>

                {/* 投票选项：纵向列表，避免标题/说明并排被误当成两个选项 */}
                <Form.List name={path('options')}>
                    {(fields, { add, remove }) => (
                        <div>
                            <Typography.Title level={5} style={sectionTitleStyle}>
                                {gLang('poll.admin.options')}
                            </Typography.Title>
                            <Typography.Paragraph type="secondary" style={sectionHintStyle}>
                                {gLang('poll.admin.optionsHint')}
                            </Typography.Paragraph>
                            <Space direction="vertical" style={{ width: '100%' }} size={12}>
                                {fields.map((field, index) => (
                                    <div key={field.key} style={cardStyle}>
                                        <Form.Item name={[field.name, 'id']} hidden>
                                            <InputNumber />
                                        </Form.Item>
                                        <FlexRow
                                            style={{
                                                marginBottom: 8,
                                                justifyContent: 'space-between',
                                            }}
                                        >
                                            <Typography.Text strong>
                                                {gLang('poll.admin.optionIndex', {
                                                    index: index + 1,
                                                })}
                                            </Typography.Text>
                                            <Button
                                                danger
                                                type="text"
                                                size="small"
                                                icon={<DeleteOutlined />}
                                                disabled={fields.length <= 2}
                                                aria-label={gLang('poll.admin.removeOption')}
                                                onClick={() => remove(field.name)}
                                            >
                                                {gLang('poll.admin.removeOption')}
                                            </Button>
                                        </FlexRow>
                                        <Form.Item
                                            name={[field.name, 'title']}
                                            label={gLang('poll.admin.optionTitle')}
                                            rules={[
                                                {
                                                    required: true,
                                                    message: gLang('poll.admin.optionRequired'),
                                                },
                                            ]}
                                            style={{ marginBottom: 8 }}
                                        >
                                            <Input
                                                maxLength={255}
                                                style={fullWidthControlStyle}
                                                placeholder={gLang(
                                                    'poll.admin.optionTitlePlaceholder'
                                                )}
                                            />
                                        </Form.Item>
                                        <Form.Item
                                            name={[field.name, 'description']}
                                            label={gLang('poll.admin.optionDescription')}
                                            extra={gLang('poll.admin.optionDescriptionHint')}
                                            style={{ marginBottom: 0 }}
                                        >
                                            <Input.TextArea
                                                maxLength={2000}
                                                autoSize={{ minRows: 1, maxRows: 3 }}
                                                style={fullWidthControlStyle}
                                                placeholder={gLang(
                                                    'poll.admin.optionDescriptionPlaceholder'
                                                )}
                                            />
                                        </Form.Item>
                                    </div>
                                ))}
                                <Button
                                    type="dashed"
                                    icon={<PlusOutlined />}
                                    disabled={fields.length >= 8}
                                    onClick={() => add({ title: '', description: '' })}
                                    block
                                >
                                    {gLang('poll.admin.addOption')}
                                </Button>
                            </Space>
                        </div>
                    )}
                </Form.List>

                {/* 权重规则：条件 / 倍率分区说明 */}
                <Form.List name={path('weightRules')}>
                    {(fields, { add, remove }) => (
                        <div>
                            <Typography.Title level={5} style={sectionTitleStyle}>
                                {gLang('poll.admin.weightRules')}
                            </Typography.Title>
                            <Typography.Paragraph type="secondary" style={sectionHintStyle}>
                                {gLang('poll.admin.weightRulesHint')}
                            </Typography.Paragraph>
                            <Typography.Paragraph
                                type="secondary"
                                style={{ ...sectionHintStyle, marginTop: -8 }}
                            >
                                {gLang('poll.admin.weightRulesExample')}
                            </Typography.Paragraph>
                            <FlexRow
                                style={{ marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}
                            >
                                <Typography.Text style={{ whiteSpace: 'nowrap' }}>
                                    {gLang('poll.admin.weightPreset')}
                                </Typography.Text>
                                <Select
                                    style={{ minWidth: 160, flex: '1 1 160px', maxWidth: 280 }}
                                    placeholder={gLang('poll.admin.weightPresetPlaceholder')}
                                    value={selectedPresetId}
                                    options={presets.map(preset => ({
                                        value: preset.id,
                                        label: preset.builtin
                                            ? preset.name
                                            : gLang('poll.admin.weightPresetLocalSuffix', {
                                                  name: preset.name,
                                              }),
                                    }))}
                                    onChange={value => setSelectedPresetId(value)}
                                />
                                <Button type="primary" onClick={applySelectedPreset}>
                                    {gLang('poll.admin.weightPresetApply')}
                                </Button>
                                <Button icon={<SaveOutlined />} onClick={openSavePresetModal}>
                                    {gLang('poll.admin.weightPresetSave')}
                                </Button>
                                <Button
                                    danger
                                    disabled={!selectedPreset || !!selectedPreset.builtin}
                                    onClick={removeSelectedLocalPreset}
                                >
                                    {gLang('poll.admin.weightPresetDelete')}
                                </Button>
                            </FlexRow>
                            <Space direction="vertical" style={{ width: '100%' }} size={12}>
                                {fields.map((field, index) => (
                                    <WeightRuleCard
                                        key={field.key}
                                        fieldName={field.name}
                                        index={index}
                                        prefix={prefix}
                                        games={games}
                                        onRemove={() => remove(field.name)}
                                        onUpdateType={eventType =>
                                            updateRuleType(field.name, eventType)
                                        }
                                    />
                                ))}
                                <Button
                                    type="dashed"
                                    icon={<PlusOutlined />}
                                    disabled={fields.length >= 64}
                                    onClick={() =>
                                        add({
                                            eventName: defaultEventName('LEVEL'),
                                            eventType: 'LEVEL',
                                            eventKey: null,
                                            operator: 'GTE',
                                            comparisonValue: '0',
                                            multiplierExpression: '1',
                                        })
                                    }
                                    block
                                >
                                    {gLang('poll.admin.addWeightRule')}
                                </Button>
                            </Space>
                        </div>
                    )}
                </Form.List>
            </Space>
            <ResponsiveModal
                size="compact"
                title={gLang('poll.admin.weightPresetSaveTitle')}
                open={saveModalOpen}
                onCancel={() => setSaveModalOpen(false)}
                onOk={confirmSavePreset}
            >
                <Form.Item
                    label={gLang('poll.admin.weightPresetNameLabel')}
                    required
                    style={{ marginBottom: 0 }}
                >
                    <Input
                        value={presetName}
                        maxLength={64}
                        placeholder={gLang('poll.admin.weightPresetNamePlaceholder')}
                        onChange={event => setPresetName(event.target.value)}
                        onPressEnter={confirmSavePreset}
                    />
                </Form.Item>
            </ResponsiveModal>
        </>
    );
};

export default PollConfigurationFields;
