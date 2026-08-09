// 发起新工单的表单组件，不包括媒体工单
// TODO refractor
//

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '@common/contexts/ThemeContext';
import styles from './TicketForm.module.css';
import {
    App,
    Alert,
    Button,
    Checkbox,
    Col,
    DatePicker,
    Divider,
    Flex,
    Form,
    Input,
    Radio,
    Row,
    Select,
    Steps,
    InputNumber,
    Spin,
    TimePicker,
    Typography,
    Upload,
} from 'antd';
import {
    CloudOutlined,
    EditOutlined,
    NotificationOutlined,
    UploadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { Link } from 'react-router';
import { gLang } from '@common/language';
import { fetchData, submitData } from '../../../../axiosConfig';
import { useUploadProps } from '@common/utils/uploadUtils';
import { Ticket, TicketAccount, TicketType } from '@ecuc/shared/types/ticket.types';
import { MediaListData, MediaStatus } from '@ecuc/shared/types/media.types';
import {
    GAME_MODES,
    RP_CHEAT_SIGNALS,
    RP_EVIDENCE_TYPES,
    RP_VIOLATION_CATEGORIES,
} from '@ecuc/shared/constants/ticket.constants';
import { isAdminRecruitmentAgeEligible } from '@ecuc/shared/utils/admin-recruitment';
import locale from 'antd/es/date-picker/locale/zh_CN';
import ErrorDisplay from '../../../../components/ErrorDisplay';
import quickInsertConfig, {
    QuickInsertExtraField,
    QuickInsertItem,
} from '../../../../config/quickInsert.config';
import {
    clearTicketDraft,
    loadTicketDraft,
    saveTicketDraft,
} from '@common/utils/ticketDraftStorage';
import { UploadFile } from 'antd/es/upload/interface';
import { convertUTCToFormat } from '@common/components/TimeConverter';
import { useAuth } from '@common/contexts/AuthContext';
import { buildEnterMotionStyle } from '@common/utils/motion';
import AccountMatchingFormItem from '../../../../components/AccountMatchingFormItem';
import CloudMaterialAgreementModal from './CloudMaterialAgreementModal';

const { Paragraph, Text } = Typography;
const { TextArea } = Input;
const { Option } = Select;

const SAVE_INTERVAL_MS = 5000;
const CLOUD_MATERIAL_EC_COIN_MIN_PRICE = 1000;
const ADMIN_RECRUITMENT_POSITION_OPTIONS = [
    {
        value: 'project_management',
        labelKey: 'ticketList.adminRecruitFields.positionProject',
        descriptionKey: 'ticketList.adminRecruitFields.positionProjectDescription',
        promptKey: 'ticketList.adminRecruit.open.projectTrackPrompt',
    },
    {
        value: 'testing_specialist',
        labelKey: 'ticketList.adminRecruitFields.positionTesting',
        descriptionKey: 'ticketList.adminRecruitFields.positionTestingDescription',
        promptKey: 'ticketList.adminRecruit.open.projectTrackPrompt',
    },
    {
        value: 'in_server_admin',
        labelKey: 'ticketList.adminRecruitFields.positionAdmin',
        descriptionKey: 'ticketList.adminRecruitFields.positionAdminDescription',
        promptKey: 'ticketList.adminRecruit.open.adminTrackPrompt',
    },
] as const;
const findAdminRecruitmentPositionOption = (value: unknown) =>
    ADMIN_RECRUITMENT_POSITION_OPTIONS.find(option => option.value === value);
const validateAdminRecruitmentPosition = (_: unknown, value: unknown): Promise<void> => {
    if (findAdminRecruitmentPositionOption(value)) {
        return Promise.resolve();
    }
    return Promise.reject(new Error(gLang('ticketList.adminRecruitFields.positionInvalid')));
};
const validateAdminRecruitmentBirthDate = (_: unknown, value: unknown): Promise<void> => {
    const birthDate = dayjs(value as string);
    if (birthDate.isValid() && isAdminRecruitmentAgeEligible(birthDate.format('YYYY-MM-DD'))) {
        return Promise.resolve();
    }
    return Promise.reject(new Error(gLang('ticketList.adminRecruitFields.birthDateAgeInvalid')));
};
const ADMIN_RECRUITMENT_EDUCATION_OPTIONS = [
    {
        value: 'middle_or_below',
        labelKey: 'ticketList.adminRecruitFields.educationMiddleOrBelow',
    },
    {
        value: 'high_school',
        labelKey: 'ticketList.adminRecruitFields.educationHighSchool',
    },
    { value: 'college', labelKey: 'ticketList.adminRecruitFields.educationCollege' },
    { value: 'bachelor', labelKey: 'ticketList.adminRecruitFields.educationBachelor' },
    { value: 'master', labelKey: 'ticketList.adminRecruitFields.educationMaster' },
    {
        value: 'doctor_or_above',
        labelKey: 'ticketList.adminRecruitFields.educationDoctorOrAbove',
    },
    { value: 'other', labelKey: 'ticketList.adminRecruitFields.educationOther' },
] as const;

const findOptionName = (
    options: Array<{ key: string; name: string }>,
    optionKey?: string
): string | undefined => {
    if (!optionKey) {
        return undefined;
    }
    return options.find(option => option.key === optionKey)?.name;
};

const normalizeTargetValue = (value?: string): string => (value ?? '').trim().toLowerCase();
const isEmptyQuickInsertValue = (value: unknown): boolean => {
    if (value === null || value === undefined) {
        return true;
    }
    if (typeof value === 'string') {
        return value.trim() === '';
    }
    return false;
};

const getQuickInsertFieldDisplayValue = (
    field: QuickInsertExtraField,
    value: unknown
): string | number => {
    if (field.inputType === 'select' && field.options) {
        const matched = field.options.find(option => option.value === value);
        if (matched) {
            return gLang(matched.labelKey);
        }
    }
    if (typeof value === 'string') {
        return value.trim();
    }
    return value as string | number;
};

const buildRpDetails = (values: Record<string, any>): string => {
    const violationCategoryName =
        findOptionName(RP_VIOLATION_CATEGORIES, values.violationCategory) ??
        values.violationCategory;
    const evidenceTypeName =
        findOptionName(RP_EVIDENCE_TYPES, values.evidenceType) ?? values.evidenceType;
    const cheatSignalNames =
        values.violationCategory === 'cheat' && Array.isArray(values.cheatSignals)
            ? values.cheatSignals
                  .map((signal: string) => findOptionName(RP_CHEAT_SIGNALS, signal) ?? signal)
                  .join(', ')
            : '';

    const lines = [
        `${gLang('ticketList.rpFields.violationCategory')}: ${violationCategoryName ?? ''}`,
        `${gLang('ticketList.rpFields.cheatSignals')}: ${cheatSignalNames || gLang('ticket.none')}`,
        `${gLang('ticketList.rpFields.evidenceType')}: ${evidenceTypeName ?? ''}`,
    ];

    if (values.evidenceType === 'replay') {
        lines.push(`${gLang('ticketList.rpFields.replayCode')}: ${values.replayCode ?? ''}`);
    }
    if (values.evidenceType === 'video') {
        lines.push(`${gLang('ticketList.rpFields.videoUrl')}: ${values.videoUrl ?? ''}`);
    }

    lines.push(`${gLang('ticketList.rpFields.sceneSummary')}: ${values.sceneSummary ?? ''}`);

    return lines.join('\n');
};

const buildAdminRecruitmentDetails = (values: Record<string, any>): string => {
    const positionOption = findAdminRecruitmentPositionOption(values.recruitmentPosition);
    const position = positionOption
        ? gLang(positionOption.labelKey)
        : String(values.recruitmentPosition ?? '').trim();
    const writtenTestQuestion = positionOption ? gLang(positionOption.promptKey) : '';
    const educationOption = ADMIN_RECRUITMENT_EDUCATION_OPTIONS.find(
        option => option.value === values.recruitmentEducation
    );
    const education = educationOption
        ? gLang(educationOption.labelKey)
        : String(values.recruitmentEducation ?? '').trim();
    const birthDate = dayjs(values.recruitmentBirthDate);
    const personalStatement = String(values.recruitmentPersonalStatement ?? '').trim();
    const writtenTest = String(values.recruitmentWrittenTest ?? '').trim();
    const attachmentFallback = gLang('ticketList.adminRecruitFields.submissionSeeAttachments');

    return [
        `【${gLang('ticketList.adminRecruitFields.submissionProfileTitle')}】`,
        `${gLang('ticketList.adminRecruitFields.position')}：${position}`,
        `${gLang('ticketList.adminRecruitFields.realName')}：${String(values.recruitmentRealName ?? '').trim()}`,
        `${gLang('ticketList.adminRecruitFields.qq')}：${String(values.recruitmentQq ?? '').trim()}`,
        `${gLang('ticketList.adminRecruitFields.birthDate')}：${birthDate.isValid() ? birthDate.format('YYYY-MM-DD') : ''}`,
        `${gLang('ticketList.adminRecruitFields.idLastFour')}：${String(
            values.recruitmentIdLastFour ?? ''
        )
            .trim()
            .toUpperCase()}`,
        `${gLang('ticketList.adminRecruitFields.highestEducation')}：${education}`,
        `${gLang('ticketList.adminRecruitFields.mcExperience')}：\n${String(values.recruitmentMcExperience ?? '').trim()}`,
        `${gLang('ticketList.adminRecruitFields.skills')}：\n${String(values.recruitmentSkills ?? '').trim()}`,
        '',
        `【${gLang('ticketList.adminRecruitFields.submissionPersonalStatementTitle')}】`,
        personalStatement || attachmentFallback,
        '',
        `【${gLang('ticketList.adminRecruitFields.submissionWrittenTestTitle')}】`,
        `${gLang('ticketList.adminRecruitFields.submissionQuestion')}：${writtenTestQuestion}`,
        `${gLang('ticketList.adminRecruitFields.submissionAnswer')}：\n${writtenTest || attachmentFallback}`,
    ].join('\n');
};

const sanitizeFormValuesForDraft = (values: Record<string, any>): Record<string, any> => {
    const sanitized: Record<string, any> = { ...values };
    if (sanitized.happened_at_date && dayjs.isDayjs(sanitized.happened_at_date)) {
        sanitized.happened_at_date = sanitized.happened_at_date.toISOString();
    }
    if (sanitized.happened_at_time && dayjs.isDayjs(sanitized.happened_at_time)) {
        sanitized.happened_at_time = sanitized.happened_at_time.format('HH:mm');
    }
    if (sanitized.recruitmentBirthDate && dayjs.isDayjs(sanitized.recruitmentBirthDate)) {
        sanitized.recruitmentBirthDate = sanitized.recruitmentBirthDate.toISOString();
    }
    delete sanitized.files;
    return sanitized;
};

const restoreFormValuesFromDraft = (values: Record<string, any>): Record<string, any> => {
    const restored: Record<string, any> = { ...values };
    if (restored.happened_at_date) {
        const date = dayjs(restored.happened_at_date);
        restored.happened_at_date = date.isValid() ? date : undefined;
    }
    if (restored.happened_at_time) {
        const time = dayjs(restored.happened_at_time, 'HH:mm');
        restored.happened_at_time = time.isValid() ? time : undefined;
    }
    if (restored.recruitmentBirthDate) {
        const birthDate = dayjs(restored.recruitmentBirthDate);
        restored.recruitmentBirthDate = birthDate.isValid() ? birthDate : undefined;
    }
    if (restored.recruitmentPosition === 'project_management_testing') {
        restored.recruitmentPosition = undefined;
    }
    return restored;
};

const extractDisplayFileName = (filePath: string): string => {
    const lastSegment = filePath.split('/').pop() ?? filePath;
    const underscoreIndex = lastSegment.indexOf('_');
    return underscoreIndex >= 0 ? lastSegment.substring(underscoreIndex + 1) : lastSegment;
};

const mapUploadedFilesToFileList = (files: string[]): UploadFile[] => {
    return files.map(filePath => ({
        uid: filePath,
        name: extractDisplayFileName(filePath),
        status: 'done' as UploadFile['status'],
    }));
};

const DISPUTE_AGREEMENT_TYPES = [TicketType.Argument, TicketType.ReportPlayer];

const getDisputeAgreementCopy = (type: TicketType) => {
    if (type === TicketType.ReportPlayer) {
        return {
            title: '举报诚信与公开裁议承诺',
            items: [
                '我确认举报内容基于真实经历和可核实材料，不捏造、拼接、隐瞒关键上下文或恶意引导处理结论。',
                '我理解举报需对内容负责；若被认定为恶意举报、伪造证据或骚扰他人，可能被驳回、扣除信誉分或受到其他处理。',
                '我理解争议较大、双方各执一词或证据模糊的举报，可能被管理员转入「公开裁议厅」进行匿名举证、公开辩论、陪审投票参考和管理员终判。',
                '我同意在公开裁议中保护双方身份，不主动公开自己或他人隐私信息，若出现问题将自行承担后果。',
            ],
            checkbox: '我已阅读并同意举报诚信与公开裁议承诺',
        };
    }
    return {
        title: '申诉诚信与公开裁议承诺',
        items: [
            '我确认申诉内容基于真实情况，不断章取义、隐瞒关键事实、伪造材料或用不完整截图误导处理。',
            '我理解申诉需对内容负责；若被认定为恶意申诉、伪造证据或反复滥用工单，可能被驳回、扣除信誉分或降低后续处理优先级。',
            '我理解争议较大、双方对证据理解不一致或需公开核验的申诉，可能被管理员转入「公开裁议厅」进行匿名举证、公开辩论、陪审投票参考和管理员终判。',
            '我同意在公开裁议中保护双方身份，不主动公开自己或他人隐私信息，若出现问题将自行承担后果。',
        ],
        checkbox: '我已阅读并同意申诉诚信与公开裁议承诺',
    };
};

/** 深度链接 ?event=wechat|rednote|visual|other 到 ME 工单活动（quickInsert）键 */
const MEDIA_EVENT_QUERY_TO_ACTIVITY: Record<'wechat' | 'rednote' | 'visual' | 'other', string> = {
    wechat: 'ECNET_LIKE',
    rednote: 'ECXHS_POST',
    visual: 'ECXHS_POST',
    other: 'OTHER',
};

const MEDIA_EVENT_CARD_META: Record<
    string,
    { icon: React.ReactNode; color: string; shadow: string; summaryKey: string }
> = {
    ECNET_LIKE: {
        icon: <NotificationOutlined />,
        color: '#13C2C2',
        shadow: 'rgba(19, 194, 194, 0.28)',
        summaryKey: 'ticketList.mediaEventSummary.ECNET_LIKE',
    },
    ECXHS_POST: {
        icon: <EditOutlined />,
        color: '#FA8C16',
        shadow: 'rgba(250, 140, 22, 0.28)',
        summaryKey: 'ticketList.mediaEventSummary.ECXHS_POST',
    },
    CLOUD_MATERIAL: {
        icon: <CloudOutlined />,
        color: '#2F54EB',
        shadow: 'rgba(47, 84, 235, 0.3)',
        summaryKey: 'ticketList.mediaEventSummary.CLOUD_MATERIAL',
    },
    OTHER: {
        icon: <UploadOutlined />,
        color: '#52C41A',
        shadow: 'rgba(82, 196, 26, 0.3)',
        summaryKey: 'ticketList.mediaEventSummary.OTHER',
    },
};

export type TicketFormInitialMediaEvent = keyof typeof MEDIA_EVENT_QUERY_TO_ACTIVITY;
export type TicketFormInitialMediaActivityKey =
    'ECNET_LIKE' | 'ECXHS_POST' | 'CLOUD_MATERIAL' | 'OTHER';

interface TicketFormProps {
    setIsModalOpen: (open: boolean) => void;
    initialType?: TicketType;
    hideTypeSelector?: boolean;
    /** /ticket/new?type=ME&event=wechat|rednote|visual|other 时预填媒体活动 */
    initialMediaEvent?: TicketFormInitialMediaEvent;
    /** 预设媒体活动模板键（用于二级弹窗选择后直达表单） */
    initialMediaActivityKey?: TicketFormInitialMediaActivityKey;
}

const TicketForm: React.FC<TicketFormProps> = ({
    setIsModalOpen,
    initialType,
    hideTypeSelector,
    initialMediaEvent,
    initialMediaActivityKey,
}) => {
    const resolvedInitialMediaActivityKey =
        initialMediaActivityKey ??
        (initialMediaEvent ? MEDIA_EVENT_QUERY_TO_ACTIVITY[initialMediaEvent] : undefined);
    const [form] = Form.useForm();
    // useModal 初始化
    const { modal } = App.useApp();
    const { modal: appModal } = App.useApp();
    const { user } = useAuth();
    const { isDark } = useTheme();

    const [isSubmitBtnDisabled, setIsSubmitBtnDisabled] = useState(false);
    const [isSpinning, setIsSpinning] = useState(true);
    const [ticketType, setTicketType] = useState<TicketType>(initialType || TicketType.None);
    const [selectedQuickInsert, setSelectedQuickInsert] = useState<string | null>(
        initialType === TicketType.MediaEvents && resolvedInitialMediaActivityKey
            ? resolvedInitialMediaActivityKey
            : null
    );
    const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
    const [isFormDisabled, setIsFormDisabled] = useState(false);
    const [isSubmitFlowLocked, setIsSubmitFlowLocked] = useState(false);
    const [isConfirmActionLocked, setIsConfirmActionLocked] = useState(false);
    const [cloudMaterialAgreementOpen, setCloudMaterialAgreementOpen] = useState(false);
    const [cloudMaterialAgreementConfirmText, setCloudMaterialAgreementConfirmText] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState<boolean>(false);
    const [recruitmentStep, setRecruitmentStep] = useState<0 | 1>(0);
    const { message: messageApi } = App.useApp();
    const rpViolationCategory = Form.useWatch('violationCategory', form);
    const rpEvidenceType = Form.useWatch('evidenceType', form);
    const cloudMaterialPurchaseMethod = Form.useWatch('cloudMaterialPurchaseMethod', form);
    const recruitmentPosition = Form.useWatch('recruitmentPosition', form);
    const recruitmentPositionOption = findAdminRecruitmentPositionOption(recruitmentPosition);
    const hasValidRecruitmentPosition = Boolean(recruitmentPositionOption);
    const effectiveRecruitmentStep: 0 | 1 =
        recruitmentStep === 1 && hasValidRecruitmentPosition ? 1 : 0;

    // ME工单媒体账号状态检查
    const [mediaData, setMediaData] = useState<MediaListData | null>(null);
    const [mediaStatusError, setMediaStatusError] = useState<string>('');
    const { uploadProps } = useUploadProps(10, uploadedFiles, setUploadedFiles, setIsUploading);
    const validateRecruitmentTextOrAttachment = (_: unknown, value: unknown): Promise<void> => {
        if ((typeof value === 'string' && value.trim().length > 0) || uploadedFiles.length > 0) {
            return Promise.resolve();
        }
        return Promise.reject(
            new Error(gLang('ticketList.adminRecruitFields.textOrAttachmentRequired'))
        );
    };
    const submittingModalRef = useRef<{ destroy: () => void } | null>(null);
    const recruitmentFlowStartRef = useRef<HTMLDivElement | null>(null);
    const clearedAccountRef = useRef<string | null>(null);
    /** While true, skip persisting draft until user answers restore prompt (avoids overwriting storage with empty form). */
    const draftResolutionPendingRef = useRef(false);
    /** 记录已通过 URL 预填的 ME 活动，避免依赖项变化导致重复 apply（如重复拼接详情模板） */
    const lastMediaUrlPresetRef = useRef<string | null>(null);
    const tryApplyInitialMediaEventRef = useRef<() => void>(() => undefined);
    const tryApplyInitialMediaActivityKeyRef = useRef<() => void>(() => undefined);
    const closeSubmittingModal = () => {
        submittingModalRef.current?.destroy();
        submittingModalRef.current = null;
    };
    const goToRecruitmentStep = useCallback((step: 0 | 1) => {
        setRecruitmentStep(step);
        window.requestAnimationFrame(() => {
            recruitmentFlowStartRef.current?.scrollIntoView({ block: 'start' });
        });
    }, []);

    useEffect(() => {
        if (
            ticketType === TicketType.Application &&
            recruitmentStep === 1 &&
            !hasValidRecruitmentPosition
        ) {
            goToRecruitmentStep(0);
        }
    }, [goToRecruitmentStep, hasValidRecruitmentPosition, recruitmentStep, ticketType]);
    const openSubmittingModal = () => {
        if (submittingModalRef.current) {
            return;
        }
        submittingModalRef.current = appModal.info({
            icon: null,
            title: null,
            content: (
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        gap: '12px',
                        padding: '8px 0',
                    }}
                >
                    <img
                        src="/logo/EaseCation.png"
                        alt=""
                        className="easecation-logo-breathe"
                        style={{ width: 160, height: 160, objectFit: 'contain' }}
                    />
                    <Flex align="center" justify="center" gap={8}>
                        <Spin size="small" />
                        <Paragraph
                            style={{
                                marginBottom: 0,
                                fontSize: 'var(--ec-font-lg)',
                                fontWeight: 600,
                            }}
                        >
                            {gLang('ticketList.submittingTitle')}
                        </Paragraph>
                    </Flex>
                </div>
            ),
            okButtonProps: {
                style: { display: 'none' },
            },
            closable: false,
            maskClosable: false,
            keyboard: false,
            centered: true,
        });
    };

    // 获取媒体账号信息
    const fetchMediaData = useCallback(async () => {
        try {
            await fetchData({
                url: '/media/list',
                method: 'GET',
                data: {},
                setData: setMediaData,
            });
            return true;
        } catch {
            setMediaData(null);
            return false;
        }
    }, []);

    // ME工单媒体账号状态检查
    const checkMediaStatusForME = useCallback(
        (mediaData: MediaListData | null) => {
            if (ticketType !== TicketType.MediaEvents) {
                setMediaStatusError('');
                return true;
            }

            if (selectedQuickInsert === 'CLOUD_MATERIAL' || selectedQuickInsert === 'ECXHS_POST') {
                setMediaStatusError('');
                return true;
            }

            if (
                !mediaData ||
                !mediaData.media ||
                [MediaStatus.Player].includes(mediaData.media.status as MediaStatus)
            ) {
                setMediaStatusError('no_media_account');
                return false;
            }

            const status = mediaData.media.status;
            if ([MediaStatus.Frozen].includes(status as MediaStatus)) {
                setMediaStatusError('invalid_media_status');
                return false;
            }

            setMediaStatusError('');
            return true;
        },
        [ticketType, selectedQuickInsert]
    );

    const applyQuickInsertAvailability = useCallback(
        (configItem?: QuickInsertItem) => {
            let shouldDisableBtn = false;
            let submitText = gLang('ticketList.submit');

            // 检查ME工单的媒体账号状态
            if (ticketType === TicketType.MediaEvents) {
                const isMediaStatusValid = checkMediaStatusForME(mediaData);
                if (!isMediaStatusValid) {
                    shouldDisableBtn = true;
                    submitText = gLang('ticketList.submit');
                }
            }

            if (configItem) {
                const now = new Date();
                if (configItem.startTime) {
                    const start = new Date(configItem.startTime + 'T00:00:00.000Z');
                    if (now < start) {
                        shouldDisableBtn = true;
                        submitText = gLang('ticketList.notstarttime');
                    }
                }
                if (configItem.endTime) {
                    const end = new Date(configItem.endTime + 'T23:59:59.999Z');
                    if (now > end) {
                        shouldDisableBtn = true;
                        submitText = gLang('ticketList.endtime');
                    }
                }
            }
            setSubmitBtnText(submitText);
            setIsSubmitBtnDisabled(shouldDisableBtn);
        },
        [ticketType, checkMediaStatusForME, mediaData]
    );

    const handleSubmit = async (values: any) => {
        if (
            ticketType === TicketType.Application &&
            !findAdminRecruitmentPositionOption(values.recruitmentPosition)
        ) {
            form.setFields([
                {
                    name: 'recruitmentPosition',
                    errors: [gLang('ticketList.adminRecruitFields.positionInvalid')],
                },
            ]);
            goToRecruitmentStep(0);
            return;
        }

        setIsSubmitFlowLocked(true);
        setError(false);
        try {
            const configItem = quickInsertConfig[ticketType]?.[values.activity];
            let details = values.details ?? '';
            if (configItem?.extraFields?.length) {
                const titleDetails = gLang(configItem.titleKey).toString();
                const extraDetails = configItem.extraFields
                    .map(field => {
                        const label = gLang(field.labelKey).toString();
                        const rawValue = values[field.name];
                        if (isEmptyQuickInsertValue(rawValue)) {
                            return '';
                        }
                        const value = getQuickInsertFieldDisplayValue(field, rawValue);
                        return `${label}: ${value}`;
                    })
                    .filter(Boolean)
                    .join('\n');
                const detailsAll = [titleDetails, extraDetails, details].filter(Boolean).join('\n');
                details = detailsAll;
            }
            if (ticketType === TicketType.ReportPlayer) {
                details = buildRpDetails(values);
            }
            if (ticketType === TicketType.Application) {
                details = buildAdminRecruitmentDetails(values);
            }
            if (DISPUTE_AGREEMENT_TYPES.includes(ticketType)) {
                const agreementCopy = getDisputeAgreementCopy(ticketType);
                const agreementLine = `\n\n【${agreementCopy.title}】用户已在提交前确认：${agreementCopy.checkbox}`;
                details = `${details || ''}${agreementLine}`;
            }

            const targetValue = [TicketType.ReportPlayer, TicketType.Others].includes(ticketType)
                ? values.targetChoose
                : values.target;
            let submitTitle = values.title;
            if (ticketType === TicketType.MediaEvents && values.activity === 'CLOUD_MATERIAL') {
                const cloudMaterialTitle = String(values.cloudMaterialTitle ?? '').trim();
                submitTitle = gLang('ticketList.cloudMaterialTicketTitle', {
                    title: cloudMaterialTitle,
                }).trim();
                if (cloudMaterialAgreementConfirmText) {
                    const agreementLine = `${gLang('ticketList.cloudMaterialAgreement.detailAgreementLabel')}: ${cloudMaterialAgreementConfirmText}`;
                    details = details ? `${details}\n${agreementLine}` : agreementLine;
                }
            }

            if (ticketType === TicketType.ReportPlayer) {
                const normalizedTarget = normalizeTargetValue(targetValue);
                if (normalizedTarget) {
                    let ticketList: Ticket[] = [];
                    try {
                        await fetchData({
                            url: '/ticket/list',
                            method: 'GET',
                            data: {},
                            setData: (data: Ticket[]) => {
                                ticketList = Array.isArray(data) ? data : [];
                            },
                        });
                    } catch {
                        ticketList = [];
                    }

                    const rpTicketIds = ticketList
                        .filter(
                            item => item.type === TicketType.ReportPlayer && Number(item.tid) > 0
                        )
                        .map(item => Number(item.tid));

                    const rpTicketDetails = await Promise.all(
                        rpTicketIds.map(async tid => {
                            let detail: Ticket | undefined;
                            try {
                                await fetchData({
                                    url: '/ticket/detail',
                                    method: 'GET',
                                    data: { tid },
                                    setData: (data: Ticket) => {
                                        detail = data;
                                    },
                                });
                            } catch {
                                detail = undefined;
                            }
                            return detail;
                        })
                    );

                    const sevenDaysAgo = dayjs().subtract(7, 'day');
                    const duplicateCount = rpTicketDetails.filter(item => {
                        if (!item) {
                            return false;
                        }
                        if (normalizeTargetValue(item.target) !== normalizedTarget) {
                            return false;
                        }
                        const createdAt = dayjs(item.create_time);
                        if (!createdAt.isValid()) {
                            return false;
                        }
                        return createdAt.isAfter(sevenDaysAgo) || createdAt.isSame(sevenDaysAgo);
                    }).length;

                    if (duplicateCount >= 1) {
                        const shouldContinue = await new Promise<boolean>(resolve => {
                            modal.confirm({
                                title: gLang('ticketList.rpDuplicateReport.title'),
                                content: (
                                    <Typography>
                                        <Paragraph>
                                            {gLang('ticketList.rpDuplicateReport.content1')}
                                        </Paragraph>
                                        <Paragraph style={{ color: '#EC5B56' }}>
                                            {gLang('ticketList.rpDuplicateReport.content2')}
                                        </Paragraph>
                                    </Typography>
                                ),
                                okText: gLang('ticketList.rpDuplicateReport.okText'),
                                cancelText: gLang('ticketList.rpDuplicateReport.cancelText'),
                                onOk: () => {
                                    resolve(true);
                                },
                                onCancel: () => {
                                    resolve(false);
                                },
                            });
                        });

                        if (!shouldContinue) {
                            setIsSubmitFlowLocked(false);
                            setIsConfirmActionLocked(false);
                            closeSubmittingModal();
                            return;
                        }
                    }
                }
            }

            const typeToClear = (values.type || ticketType) as TicketType;
            openSubmittingModal();
            setIsModalOpen(false);
            await submitData({
                data: {
                    type: values.type,
                    account: values.account,
                    target: targetValue,
                    details: details,
                    files: uploadedFiles,
                    happened_at_date: values.happened_at_date,
                    happened_at_time: values.happened_at_time,
                    gameMode: values.gameMode,
                    judgementConsent: Boolean(values.judgementConsent),
                    recruitmentBirthDate:
                        ticketType === TicketType.Application &&
                        dayjs(values.recruitmentBirthDate).isValid()
                            ? dayjs(values.recruitmentBirthDate).format('YYYY-MM-DD')
                            : undefined,
                    title: submitTitle,
                },
                url: '/ticket/new',
                redirectTo: '/ticket?submitted=1',
                successMessage: 'ticketList.success',
                method: 'POST',
                setIsFormDisabled: setIsFormDisabled,
                setIsModalOpen: setIsModalOpen,
            });
            if (typeToClear) {
                clearTicketDraft(typeToClear);
            }
        } catch {
            setError(true);
            setIsFormDisabled(false);
            setIsSubmitFlowLocked(false);
            setIsConfirmActionLocked(false);
            closeSubmittingModal();
        }
    };

    const applyQuickInsertByKey = useCallback(
        async (value: string) => {
            const previousActivity = form.getFieldValue('activity');
            const isSameActivity = previousActivity === value;
            setSelectedQuickInsert(value);
            const configItem = quickInsertConfig[ticketType]?.[value];
            applyQuickInsertAvailability(configItem);
            if (!configItem) return;
            if (configItem.extraFields?.length) {
                if (!isSameActivity) {
                    form.resetFields(configItem.extraFields.map(f => f.name));
                }

                // 处理autoType字段
                for (const field of configItem.extraFields) {
                    if (field.autoType === 'mediaID') {
                        try {
                            // 获取当前用户的openid
                            const userOpenid = user?.openid;
                            if (userOpenid) {
                                // 调用API获取媒体信息
                                let mediaId = null;
                                await fetchData({
                                    url: '/media/list',
                                    method: 'GET',
                                    data: {},
                                    setData: response => {
                                        if (
                                            response &&
                                            response.is_media_member &&
                                            response.media
                                        ) {
                                            mediaId = response.media.id;
                                        }
                                    },
                                });

                                if (mediaId) {
                                    // 如果有媒体信息，填写媒体ID
                                    form.setFieldValue(field.name, mediaId);
                                } else {
                                    // 如果没有媒体信息，填入空值
                                    form.setFieldValue(field.name, gLang('ticket.none'));
                                }
                            } else {
                                // 如果没有 openid，填入空值
                                form.setFieldValue(field.name, gLang('ticket.none'));
                            }
                        } catch {
                            // 出错时填入空值
                            form.setFieldValue(field.name, gLang('ticket.none'));
                        }
                    }
                }
            } else {
                const details = form.getFieldValue('details') ?? '';
                const template = gLang(configItem.contentKey).toString();
                form.setFieldsValue({
                    details: details !== '' ? `${template}\n${details}` : template,
                });
            }
        },
        [ticketType, applyQuickInsertAvailability, form, user]
    );

    const handleQuickInsertChange = (value: string) => {
        form.setFieldValue('activity', value);
        void applyQuickInsertByKey(value);
    };

    useEffect(() => {
        if (
            selectedQuickInsert !== 'CLOUD_MATERIAL' ||
            cloudMaterialPurchaseMethod === 'ec_coin' ||
            cloudMaterialPurchaseMethod === 'voucher'
        ) {
            return;
        }
        form.setFieldValue('cloudMaterialPrice', undefined);
    }, [selectedQuickInsert, cloudMaterialPurchaseMethod, form]);

    const [chooseGameList, setChooseGameList] = useState<TicketAccount[]>([]);
    const [chooseGameFrozenList, setChooseGameFrozenList] = useState<TicketAccount[]>([]);
    const [submitBtnText, setSubmitBtnText] = useState<string>(gLang('ticketList.submit'));
    const [accountOptionsLoaded, setAccountOptionsLoaded] = useState(false);

    // 自招申请状态：'before' - 未开始 'open' - 进行中 'closed' - 已结束
    const [adminApplicationStatus, setAdminApplicationStatus] = useState<
        'before' | 'open' | 'closed'
    >('before');
    const [countdown, setCountdown] = useState('');
    const [adminRecruitmentScheduleStatus, setAdminRecruitmentScheduleStatus] = useState<
        'loading' | 'ready' | 'error'
    >('loading');

    const [openTime, setOpenTime] = useState<dayjs.Dayjs | null>(null);
    const [closeTime, setCloseTime] = useState<dayjs.Dayjs | null>(null);

    const updateAdminRecruitmentTiming = useCallback(
        (currentOpenTime: dayjs.Dayjs, currentCloseTime: dayjs.Dayjs) => {
            const now = dayjs();
            const targetTime = now.isBefore(currentOpenTime) ? currentOpenTime : currentCloseTime;

            if (!now.isBefore(currentCloseTime)) {
                setAdminApplicationStatus('closed');
                setCountdown('');
                return;
            }

            setAdminApplicationStatus(now.isBefore(currentOpenTime) ? 'before' : 'open');
            const diff = targetTime.diff(now);
            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((diff % (1000 * 60)) / 1000);
            setCountdown(
                gLang('ticket.durationDhms', {
                    days: String(days),
                    hours: String(hours),
                    minutes: String(minutes),
                    seconds: String(seconds),
                })
            );
        },
        []
    );

    const loadAdminRecruitmentSchedule = useCallback(async () => {
        setAdminRecruitmentScheduleStatus('loading');
        try {
            const data = await fetchData<{ openTime: string; closeTime: string }>({
                url: '/ticket/adminRecruitmentTime',
                method: 'GET',
                data: {},
            });
            const nextOpenTime = dayjs(data.openTime);
            const nextCloseTime = dayjs(data.closeTime);
            if (
                !nextOpenTime.isValid() ||
                !nextCloseTime.isValid() ||
                !nextCloseTime.isAfter(nextOpenTime)
            ) {
                throw new Error('Invalid admin recruitment schedule');
            }

            setOpenTime(nextOpenTime);
            setCloseTime(nextCloseTime);
            updateAdminRecruitmentTiming(nextOpenTime, nextCloseTime);
            setAdminRecruitmentScheduleStatus('ready');
        } catch {
            setAdminRecruitmentScheduleStatus('error');
        }
    }, [updateAdminRecruitmentTiming]);

    const tryApplyInitialMediaEvent = useCallback(() => {
        if (!initialMediaEvent || ticketType !== TicketType.MediaEvents) {
            return;
        }
        if (draftResolutionPendingRef.current || isSpinning || error || !accountOptionsLoaded) {
            return;
        }
        const activityKey = MEDIA_EVENT_QUERY_TO_ACTIVITY[initialMediaEvent];
        if (!activityKey || !quickInsertConfig[TicketType.MediaEvents]?.[activityKey]) {
            return;
        }
        const presetKey = `${initialMediaEvent}:${activityKey}`;
        if (lastMediaUrlPresetRef.current === presetKey) {
            return;
        }
        lastMediaUrlPresetRef.current = presetKey;
        form.setFieldsValue({ activity: activityKey });
        void applyQuickInsertByKey(activityKey);
    }, [
        initialMediaEvent,
        ticketType,
        isSpinning,
        error,
        accountOptionsLoaded,
        form,
        applyQuickInsertByKey,
    ]);

    const tryApplyInitialMediaActivityKey = useCallback(() => {
        if (!resolvedInitialMediaActivityKey || ticketType !== TicketType.MediaEvents) {
            return;
        }
        if (draftResolutionPendingRef.current || isSpinning || error || !accountOptionsLoaded) {
            return;
        }
        if (!quickInsertConfig[TicketType.MediaEvents]?.[resolvedInitialMediaActivityKey]) {
            return;
        }
        const presetKey = `activity_key:${resolvedInitialMediaActivityKey}`;
        if (lastMediaUrlPresetRef.current === presetKey) {
            return;
        }
        if (
            form.getFieldValue('activity') === resolvedInitialMediaActivityKey &&
            selectedQuickInsert === resolvedInitialMediaActivityKey
        ) {
            lastMediaUrlPresetRef.current = presetKey;
            return;
        }
        lastMediaUrlPresetRef.current = presetKey;
        form.setFieldsValue({ activity: resolvedInitialMediaActivityKey });
        void applyQuickInsertByKey(resolvedInitialMediaActivityKey);
    }, [
        resolvedInitialMediaActivityKey,
        ticketType,
        isSpinning,
        error,
        accountOptionsLoaded,
        selectedQuickInsert,
        form,
        applyQuickInsertByKey,
    ]);

    tryApplyInitialMediaEventRef.current = tryApplyInitialMediaEvent;
    tryApplyInitialMediaActivityKeyRef.current = tryApplyInitialMediaActivityKey;

    useEffect(() => {
        tryApplyInitialMediaEvent();
    }, [tryApplyInitialMediaEvent]);
    useEffect(() => {
        tryApplyInitialMediaActivityKey();
    }, [tryApplyInitialMediaActivityKey]);

    useEffect(() => {
        if (!ticketType) {
            return;
        }
        const draft = loadTicketDraft(ticketType);
        if (!draft) {
            draftResolutionPendingRef.current = false;
            setUploadedFiles([]);
            const presetMediaActivity =
                ticketType === TicketType.MediaEvents ? resolvedInitialMediaActivityKey : undefined;
            setSelectedQuickInsert(presetMediaActivity ?? null);
            form.setFieldsValue({
                type: ticketType,
                files: [],
                activity: presetMediaActivity,
            });
            if (presetMediaActivity) {
                lastMediaUrlPresetRef.current = `activity_key:${presetMediaActivity}`;
                void applyQuickInsertByKey(presetMediaActivity);
            }
            applyQuickInsertAvailability();
            return;
        }

        draftResolutionPendingRef.current = true;
        setUploadedFiles([]);
        setSelectedQuickInsert(null);
        form.setFieldsValue({ type: ticketType, files: [] });
        applyQuickInsertAvailability();

        const applyDraftToForm = () => {
            const restoredValues = restoreFormValuesFromDraft(draft.formValues);
            const fileList = mapUploadedFilesToFileList(draft.uploadedFiles ?? []);
            setUploadedFiles(draft.uploadedFiles ?? []);

            const draftQuickInsert = draft.selectedQuickInsert ?? null;
            const quickInsertConfigItem = draftQuickInsert
                ? quickInsertConfig[ticketType]?.[draftQuickInsert]
                : undefined;

            if (!quickInsertConfigItem) {
                setSelectedQuickInsert(null);
                applyQuickInsertAvailability();
            } else {
                setSelectedQuickInsert(draftQuickInsert);
                applyQuickInsertAvailability(quickInsertConfigItem);
                lastMediaUrlPresetRef.current = `activity_key:${draftQuickInsert}`;
            }

            form.setFieldsValue({
                ...restoredValues,
                type: ticketType,
                files: fileList,
            });
        };

        const instance = modal.confirm({
            title: gLang('ticketList.draftRestorePromptTitle'),
            content: gLang('ticketList.draftRestorePromptContent'),
            okText: gLang('ticketList.draftRestoreOk'),
            cancelText: gLang('ticketList.draftRestoreCancel'),
            onOk: () => {
                draftResolutionPendingRef.current = false;
                applyDraftToForm();
                messageApi.success(gLang('ticketList.draftRestored'));
            },
            onCancel: () => {
                draftResolutionPendingRef.current = false;
                clearTicketDraft(ticketType);
                queueMicrotask(() => {
                    tryApplyInitialMediaEventRef.current();
                    tryApplyInitialMediaActivityKeyRef.current();
                });
            },
        });

        return () => {
            instance.destroy();
        };
    }, [
        ticketType,
        form,
        messageApi,
        applyQuickInsertAvailability,
        modal,
        resolvedInitialMediaActivityKey,
    ]);

    useEffect(() => {
        if (!ticketType) {
            return;
        }
        const intervalId = window.setInterval(() => {
            if (draftResolutionPendingRef.current) {
                return;
            }
            const currentValues = form.getFieldsValue(true);
            const valuesToSave = sanitizeFormValuesForDraft({
                ...currentValues,
                type: ticketType,
            });
            saveTicketDraft(ticketType, {
                formValues: valuesToSave,
                uploadedFiles,
                selectedQuickInsert,
                timestamp: Date.now(),
            });
        }, SAVE_INTERVAL_MS);

        return () => {
            window.clearInterval(intervalId);
            if (draftResolutionPendingRef.current) {
                return;
            }
            const currentValues = form.getFieldsValue(true);
            const valuesToSave = sanitizeFormValuesForDraft({
                ...currentValues,
                type: ticketType,
            });
            saveTicketDraft(ticketType, {
                formValues: valuesToSave,
                uploadedFiles,
                selectedQuickInsert,
                timestamp: Date.now(),
            });
        };
    }, [form, ticketType, uploadedFiles, selectedQuickInsert]);

    useEffect(() => {
        void loadAdminRecruitmentSchedule();
    }, [loadAdminRecruitmentSchedule]);

    useEffect(() => {
        setIsSpinning(true);
        setError(false);
        setAccountOptionsLoaded(false);
        const fetchPromises: Promise<unknown>[] = [
            fetchData<TicketAccount[]>({
                url: '/ticket/chooseList',
                method: 'GET',
                data: { type: 'game' },
                setData: setChooseGameList,
            }),
            fetchData<TicketAccount[]>({
                url: '/ticket/chooseList',
                method: 'GET',
                data: { type: 'frozen' },
                setData: setChooseGameFrozenList,
            }),
        ];

        // 如果是ME工单，需要获取媒体账号信息
        if (ticketType === TicketType.MediaEvents) {
            fetchPromises.push(
                fetchMediaData().then(success => {
                    if (!success) {
                        setError(true);
                    }
                })
            );
        }

        Promise.all(fetchPromises).finally(() => {
            setIsSpinning(false);
            setAccountOptionsLoaded(true);
        });
    }, [ticketType, fetchMediaData]);

    useEffect(() => {
        if (!ticketType || !accountOptionsLoaded || error) {
            return;
        }

        const currentAccountId = form.getFieldValue('account');
        if (!currentAccountId) {
            return;
        }

        const availableAccounts =
            (ticketType === TicketType.WeChatUnfreeze ? chooseGameFrozenList : chooseGameList) ??
            [];
        const isAccountStillBound = availableAccounts.some(
            account => account.id === currentAccountId
        );

        if (isAccountStillBound) {
            return;
        }

        const previousClearedAccount = clearedAccountRef.current;
        clearedAccountRef.current = currentAccountId;
        form.setFieldsValue({ account: undefined });

        if (previousClearedAccount !== currentAccountId) {
            messageApi.warning(gLang('ticketList.accountNoLongerBound'));
        }

        if (draftResolutionPendingRef.current) {
            return;
        }

        const currentValues = form.getFieldsValue(true);
        const sanitizedValues = sanitizeFormValuesForDraft({
            ...currentValues,
            account: undefined,
            type: ticketType,
        });

        saveTicketDraft(ticketType, {
            formValues: sanitizedValues,
            uploadedFiles,
            selectedQuickInsert,
            timestamp: Date.now(),
        });
    }, [
        accountOptionsLoaded,
        chooseGameFrozenList,
        chooseGameList,
        clearedAccountRef,
        form,
        messageApi,
        error,
        selectedQuickInsert,
        ticketType,
        uploadedFiles,
    ]);

    // 倒计时
    useEffect(() => {
        if (
            adminRecruitmentScheduleStatus !== 'ready' ||
            adminApplicationStatus === 'closed' ||
            !openTime ||
            !closeTime ||
            !dayjs().isBefore(closeTime)
        ) {
            return;
        }

        const timer = window.setInterval(
            () => updateAdminRecruitmentTiming(openTime, closeTime),
            1000
        );
        return () => window.clearInterval(timer);
    }, [
        adminApplicationStatus,
        adminRecruitmentScheduleStatus,
        closeTime,
        openTime,
        updateAdminRecruitmentTiming,
    ]);

    const showSubmitConfirmModal = () => {
        const agreementCopy = DISPUTE_AGREEMENT_TYPES.includes(ticketType)
            ? getDisputeAgreementCopy(ticketType)
            : null;
        modal.confirm({
            title: gLang('ticketList.confirmTitle'),
            content: (
                <Typography>
                    <Paragraph>{gLang('ticketList.confirmContent1')}</Paragraph>
                    <Paragraph>{gLang('ticketList.confirmContent2')}</Paragraph>
                    {agreementCopy && (
                        <>
                            <Paragraph>
                                <Text strong>{agreementCopy.title}</Text>
                            </Paragraph>
                            {agreementCopy.items.map(item => (
                                <Paragraph key={item} style={{ marginBottom: 6 }}>
                                    · {item}
                                </Paragraph>
                            ))}
                        </>
                    )}
                    <Paragraph style={{ color: '#EC5B56' }}>
                        {gLang('ticketList.confirmContent3')}
                    </Paragraph>
                </Typography>
            ),
            okText: agreementCopy ? '确认并提交' : undefined,
            okButtonProps: {
                disabled: isConfirmActionLocked || isSubmitFlowLocked,
            },
            cancelButtonProps: {
                disabled: isConfirmActionLocked || isSubmitFlowLocked,
            },
            onOk: () => {
                setIsConfirmActionLocked(true);
                setIsSubmitFlowLocked(true);
                form.submit();
            },
        });
    };

    const handleSubmitClick = async () => {
        if (
            ticketType === TicketType.Application &&
            !findAdminRecruitmentPositionOption(form.getFieldValue('recruitmentPosition'))
        ) {
            form.setFields([
                {
                    name: 'recruitmentPosition',
                    errors: [gLang('ticketList.adminRecruitFields.positionInvalid')],
                },
            ]);
            goToRecruitmentStep(0);
            return;
        }

        try {
            await form.validateFields();
        } catch {
            return;
        }

        if (ticketType === TicketType.MediaEvents && selectedQuickInsert === 'CLOUD_MATERIAL') {
            setCloudMaterialAgreementOpen(true);
            return;
        }

        showSubmitConfirmModal();
    };

    const handleRecruitmentContinue = async () => {
        try {
            await form.validateFields(['recruitmentPosition']);
            if (!findAdminRecruitmentPositionOption(form.getFieldValue('recruitmentPosition'))) {
                return;
            }
            goToRecruitmentStep(1);
        } catch {
            // The role card field displays the validation message in place.
        }
    };

    const handleClear = () => {
        modal.confirm({
            title: gLang('ticketList.clearConfirmTitle'),
            content: gLang('ticketList.clearConfirmContent'),
            onOk: () => {
                // Clear form fields except type
                const currentType = form.getFieldValue('type');
                form.resetFields();
                form.setFieldsValue({
                    type: currentType,
                    files: [],
                });

                // Clear uploaded files
                setUploadedFiles([]);

                // Clear quick insert selection
                setSelectedQuickInsert(null);
                setCloudMaterialAgreementConfirmText('');
                if (ticketType === TicketType.Application) {
                    goToRecruitmentStep(0);
                }

                // Clear draft
                if (ticketType) {
                    clearTicketDraft(ticketType);
                }

                if (
                    ticketType === TicketType.MediaEvents &&
                    (initialMediaEvent || initialMediaActivityKey)
                ) {
                    lastMediaUrlPresetRef.current = null;
                }

                messageApi.success(gLang('ticketList.clearSuccess'));
            },
        });
    };

    const shouldHideMeActivitySelector =
        ticketType === TicketType.MediaEvents &&
        hideTypeSelector &&
        Boolean(resolvedInitialMediaActivityKey);
    const shouldShowMeActivityFormFields =
        ticketType !== TicketType.MediaEvents ||
        Boolean(selectedQuickInsert) ||
        Boolean(shouldHideMeActivitySelector && resolvedInitialMediaActivityKey);
    const attachmentExtraText =
        ticketType === TicketType.Application
            ? gLang('ticketList.adminRecruitFields.attachmentsExtra')
            : ticketType === TicketType.MediaEvents && selectedQuickInsert === 'CLOUD_MATERIAL'
              ? gLang('ticketList.cloudMaterialAttachmentNote')
              : ticketType === TicketType.MediaEvents && selectedQuickInsert === 'ECXHS_POST'
                ? gLang('ticketList.visualCreationScreenshotNote')
                : gLang('ticketList.attachmentsExtra');
    const shouldShowDisputeAgreement = DISPUTE_AGREEMENT_TYPES.includes(ticketType);
    const disputeAgreementCopy = shouldShowDisputeAgreement
        ? getDisputeAgreementCopy(ticketType)
        : null;

    return (
        <>
            <CloudMaterialAgreementModal
                open={cloudMaterialAgreementOpen}
                isDark={isDark}
                onCancel={() => setCloudMaterialAgreementOpen(false)}
                onConfirm={confirmationText => {
                    setCloudMaterialAgreementConfirmText(confirmationText);
                    setCloudMaterialAgreementOpen(false);
                    showSubmitConfirmModal();
                }}
            />
            {isSpinning && !error && <Spin spinning={true} fullscreen />}
            {error && (
                <ErrorDisplay
                    onRetry={() => {
                        setError(false);
                        setIsSpinning(true);
                        // 重新加载数据
                        Promise.all([
                            fetchData({
                                url: '/ticket/chooseList',
                                method: 'GET',
                                data: { type: 'game' },
                                setData: setChooseGameList,
                            }),
                            fetchData({
                                url: '/ticket/chooseList',
                                method: 'GET',
                                data: { type: 'frozen' },
                                setData: setChooseGameFrozenList,
                            }),
                        ]).finally(() => setIsSpinning(false));
                    }}
                />
            )}
            {!error && (
                <Typography>
                    {ticketType !== TicketType.Application && (
                        <Paragraph>{gLang('ticketList.newIntro')}</Paragraph>
                    )}
                    {ticketType === TicketType.Application && <div ref={recruitmentFlowStartRef} />}
                    {/* 招新申请工单 */}
                    {ticketType === TicketType.Application &&
                        (adminRecruitmentScheduleStatus !== 'ready' ||
                            adminApplicationStatus !== 'open' ||
                            effectiveRecruitmentStep === 0) && (
                            <div className={styles.adminRecruitmentStatus}>
                                {adminRecruitmentScheduleStatus === 'loading' && (
                                    <div className={styles.adminRecruitmentStatusLoading}>
                                        <Spin size="small" />
                                        <Text type="secondary">
                                            {gLang('ticketList.adminRecruit.scheduleLoading')}
                                        </Text>
                                    </div>
                                )}
                                {adminRecruitmentScheduleStatus === 'error' && (
                                    <Alert
                                        className={styles.adminRecruitmentStatusContent}
                                        type="error"
                                        showIcon
                                        message={gLang(
                                            'ticketList.adminRecruit.scheduleLoadFailed'
                                        )}
                                        action={
                                            <Button
                                                size="small"
                                                onClick={() => void loadAdminRecruitmentSchedule()}
                                            >
                                                {gLang('retry')}
                                            </Button>
                                        }
                                    />
                                )}
                                {adminRecruitmentScheduleStatus === 'ready' &&
                                    openTime &&
                                    closeTime && (
                                        <div
                                            key={adminApplicationStatus}
                                            className={styles.adminRecruitmentStatusContent}
                                            style={buildEnterMotionStyle(0, {
                                                durationVar: 'var(--motion-duration-normal)',
                                                distanceVar: 'var(--motion-distance-xs)',
                                            })}
                                        >
                                            {adminApplicationStatus === 'before' && (
                                                <Typography>
                                                    <Paragraph
                                                        style={{
                                                            color: '#1890ff',
                                                            fontWeight: 'bold',
                                                            fontSize: 'var(--ec-font-md)',
                                                        }}
                                                    >
                                                        {gLang(
                                                            'ticketList.adminRecruit.before.title',
                                                            {
                                                                countdown,
                                                            }
                                                        )}
                                                    </Paragraph>
                                                    <Paragraph style={{ color: '#1890ff' }}>
                                                        {gLang(
                                                            'ticketList.adminRecruit.before.openTime',
                                                            {
                                                                time: convertUTCToFormat(
                                                                    openTime.toISOString(),
                                                                    gLang('ticket.dateTimeFormat')
                                                                ),
                                                            }
                                                        )}
                                                    </Paragraph>
                                                    <Paragraph style={{ color: '#1890ff' }}>
                                                        {gLang(
                                                            'ticketList.adminRecruit.before.closeTime',
                                                            {
                                                                time: convertUTCToFormat(
                                                                    closeTime.toISOString(),
                                                                    gLang('ticket.dateTimeFormat')
                                                                ),
                                                            }
                                                        )}
                                                    </Paragraph>
                                                    <Paragraph>
                                                        {gLang(
                                                            'ticketList.adminRecruit.before.intro'
                                                        )}
                                                    </Paragraph>
                                                </Typography>
                                            )}

                                            {adminApplicationStatus === 'open' && (
                                                <Typography>
                                                    <Paragraph
                                                        style={{
                                                            color: '#52c41a',
                                                            fontWeight: 'bold',
                                                            fontSize: 'var(--ec-font-md)',
                                                        }}
                                                    >
                                                        {gLang(
                                                            'ticketList.adminRecruit.open.title',
                                                            {
                                                                countdown,
                                                            }
                                                        )}
                                                    </Paragraph>
                                                    <Paragraph style={{ color: '#52c41a' }}>
                                                        {gLang(
                                                            'ticketList.adminRecruit.open.closeTime',
                                                            {
                                                                time: convertUTCToFormat(
                                                                    closeTime.toISOString(),
                                                                    gLang('ticket.dateTimeFormat')
                                                                ),
                                                            }
                                                        )}
                                                    </Paragraph>
                                                    <Paragraph>
                                                        {gLang(
                                                            'ticketList.adminRecruit.open.intro'
                                                        )}
                                                    </Paragraph>
                                                </Typography>
                                            )}

                                            {adminApplicationStatus === 'closed' && (
                                                <Typography>
                                                    <Paragraph
                                                        style={{
                                                            color: '#EC5B56',
                                                            fontSize: 'var(--ec-font-md)',
                                                            fontWeight: 'bold',
                                                        }}
                                                    >
                                                        {gLang(
                                                            'ticketList.adminRecruit.closed.title'
                                                        )}
                                                    </Paragraph>
                                                    <Paragraph>
                                                        {gLang(
                                                            'ticketList.adminRecruit.closed.notice',
                                                            {
                                                                time: convertUTCToFormat(
                                                                    closeTime.toISOString(),
                                                                    gLang('ticket.dateTimeFormat')
                                                                ),
                                                            }
                                                        )}
                                                    </Paragraph>
                                                </Typography>
                                            )}
                                        </div>
                                    )}
                            </div>
                        )}

                    {ticketType === TicketType.Application &&
                        adminRecruitmentScheduleStatus === 'ready' &&
                        adminApplicationStatus === 'open' && (
                            <div>
                                <Steps
                                    className={styles.recruitmentSteps}
                                    size="small"
                                    current={effectiveRecruitmentStep}
                                    items={[
                                        {
                                            title: gLang('ticketList.adminRecruitFields.stepRoles'),
                                        },
                                        {
                                            title: gLang(
                                                'ticketList.adminRecruitFields.stepApplication'
                                            ),
                                        },
                                    ]}
                                />
                            </div>
                        )}

                    {[TicketType.Consultation].includes(ticketType) && (
                        <Paragraph style={{ color: '#EC5B56', marginTop: '-10px' }}>
                            {gLang('ticketList.newIntroPublic')}
                        </Paragraph>
                    )}
                    <Form
                        form={form}
                        layout="vertical"
                        initialValues={{
                            type: initialType,
                        }}
                        onFinish={handleSubmit}
                        onFinishFailed={() => {
                            setIsSubmitFlowLocked(false);
                            setIsConfirmActionLocked(false);
                            closeSubmittingModal();
                        }}
                        autoComplete="off"
                        disabled={isFormDisabled}
                    >
                        {!hideTypeSelector && (
                            <Form.Item
                                name="type"
                                label={gLang('ticketList.type')}
                                rules={[
                                    {
                                        required: true,
                                        message: gLang('required'),
                                    },
                                ]}
                                extra={gLang(`ticketList.typeExtra.${ticketType}`)}
                            >
                                <Select
                                    onChange={value => {
                                        setTicketType(value);
                                        setSelectedQuickInsert(null);
                                        setRecruitmentStep(0);
                                        // 如果是ME工单，需要重新获取媒体账号信息
                                        if (value === TicketType.MediaEvents) {
                                            fetchMediaData().then(() => {
                                                applyQuickInsertAvailability();
                                            });
                                        } else {
                                            applyQuickInsertAvailability();
                                        }
                                        form.resetFields([
                                            'account',
                                            'target',
                                            'targetChoose',
                                            'quickInsert',
                                            'violationCategory',
                                            'cheatSignals',
                                            'evidenceType',
                                            'replayCode',
                                            'videoUrl',
                                            'sceneSummary',
                                            'judgementConsent',
                                            'recruitmentPosition',
                                            'recruitmentRealName',
                                            'recruitmentQq',
                                            'recruitmentBirthDate',
                                            'recruitmentIdLastFour',
                                            'recruitmentEducation',
                                            'recruitmentMcExperience',
                                            'recruitmentSkills',
                                            'recruitmentPersonalStatement',
                                            'recruitmentWrittenTest',
                                        ]);
                                    }}
                                >
                                    <Option value={TicketType.Argument}>
                                        {gLang('ticket.type.AG')}
                                    </Option>
                                    <Option value={TicketType.ReportPlayer}>
                                        {gLang('ticket.type.RP')}
                                    </Option>
                                    <Option value={TicketType.ResendProduct}>
                                        {gLang('ticket.type.SP')}
                                    </Option>
                                    <Option value={TicketType.WeChatUnfreeze}>
                                        {gLang('ticket.type.AW')}
                                    </Option>
                                    <Option value={TicketType.Consultation}>
                                        {gLang('ticket.type.OP')}
                                    </Option>
                                    <Option value={TicketType.Suggestion}>
                                        {gLang('ticket.type.JY')}
                                    </Option>
                                    <Option value={TicketType.ReportStaff}>
                                        {gLang('ticket.type.RS')}
                                    </Option>
                                    <Option value={TicketType.MediaEvents}>
                                        {gLang('ticket.type.ME')}
                                    </Option>
                                    <Option value={TicketType.Others}>
                                        {gLang('ticket.type.OT')}
                                    </Option>
                                    <Option value={TicketType.Application}>
                                        {gLang('ticket.type.AP')}
                                    </Option>
                                </Select>
                            </Form.Item>
                        )}
                        {hideTypeSelector && (
                            <Form.Item name="type" hidden>
                                <Input type="hidden" />
                            </Form.Item>
                        )}
                        {ticketType === TicketType.Application &&
                            adminRecruitmentScheduleStatus === 'ready' &&
                            adminApplicationStatus === 'open' &&
                            effectiveRecruitmentStep === 0 && (
                                <div
                                    className={styles.recruitmentPage}
                                    style={buildEnterMotionStyle(0, {
                                        durationVar: 'var(--motion-duration-normal)',
                                        distanceVar: 'var(--motion-distance-xs)',
                                    })}
                                >
                                    <div className={styles.recruitmentRoleIntro}>
                                        <Text className={styles.recruitmentRoleIntroTitle} strong>
                                            {gLang('ticketList.adminRecruitFields.roleIntroTitle')}
                                        </Text>
                                        <Text type="secondary">
                                            {gLang(
                                                'ticketList.adminRecruitFields.roleIntroDescription'
                                            )}
                                        </Text>
                                    </div>
                                    <Form.Item
                                        name="recruitmentPosition"
                                        label={gLang('ticketList.adminRecruitFields.position')}
                                        extra={gLang('ticketList.adminRecruitFields.positionExtra')}
                                        rules={[
                                            {
                                                validator: validateAdminRecruitmentPosition,
                                            },
                                        ]}
                                    >
                                        <Radio.Group className={styles.recruitmentRoleGroup}>
                                            {ADMIN_RECRUITMENT_POSITION_OPTIONS.map(option => (
                                                <Radio
                                                    key={option.value}
                                                    value={option.value}
                                                    className={`${styles.recruitmentRoleOption} ${
                                                        recruitmentPosition === option.value
                                                            ? styles.recruitmentRoleOptionSelected
                                                            : ''
                                                    }`}
                                                >
                                                    <span className={styles.recruitmentRoleCopy}>
                                                        <span
                                                            className={
                                                                styles.recruitmentRoleOptionTitle
                                                            }
                                                        >
                                                            {gLang(option.labelKey)}
                                                        </span>
                                                        <span
                                                            className={
                                                                styles.recruitmentRoleOptionDescription
                                                            }
                                                        >
                                                            {gLang(option.descriptionKey)}
                                                        </span>
                                                    </span>
                                                </Radio>
                                            ))}
                                        </Radio.Group>
                                    </Form.Item>
                                    <Flex justify="flex-end">
                                        <Button
                                            type="primary"
                                            onClick={() => void handleRecruitmentContinue()}
                                        >
                                            {gLang(
                                                'ticketList.adminRecruitFields.continueApplication'
                                            )}
                                        </Button>
                                    </Flex>
                                </div>
                            )}
                        {!(
                            [TicketType.Application].includes(ticketType) &&
                            (adminRecruitmentScheduleStatus !== 'ready' ||
                                adminApplicationStatus !== 'open' ||
                                effectiveRecruitmentStep === 0)
                        ) && (
                            <>
                                {ticketType === TicketType.Application && (
                                    <>
                                        <Form.Item
                                            name="recruitmentPosition"
                                            hidden
                                            rules={[
                                                {
                                                    validator: validateAdminRecruitmentPosition,
                                                },
                                            ]}
                                        >
                                            <Input type="hidden" />
                                        </Form.Item>
                                        <Divider titlePlacement="start">
                                            {gLang(
                                                'ticketList.adminRecruitFields.sectionApplication'
                                            )}
                                        </Divider>
                                        <div className={styles.recruitmentSelectedRole}>
                                            <div>
                                                <Text type="secondary">
                                                    {gLang(
                                                        'ticketList.adminRecruitFields.selectedPosition'
                                                    )}
                                                </Text>
                                                <Text
                                                    className={styles.recruitmentSelectedRoleName}
                                                    strong
                                                >
                                                    {gLang(recruitmentPositionOption!.labelKey)}
                                                </Text>
                                            </div>
                                            <Button
                                                type="link"
                                                onClick={() => goToRecruitmentStep(0)}
                                            >
                                                {gLang(
                                                    'ticketList.adminRecruitFields.changePosition'
                                                )}
                                            </Button>
                                        </div>
                                    </>
                                )}
                                {[
                                    TicketType.Argument,
                                    TicketType.ReportPlayer,
                                    TicketType.ResendProduct,
                                    TicketType.Suggestion,
                                    TicketType.WeChatUnfreeze,
                                    TicketType.ReportStaff,
                                    TicketType.Application,
                                    TicketType.Others,
                                    TicketType.MediaEvents,
                                ].includes(ticketType) && (
                                    <Form.Item
                                        name="account"
                                        label={gLang('ticketList.account.' + ticketType)}
                                        rules={[
                                            {
                                                required: ![
                                                    TicketType.Others,
                                                    TicketType.ReportStaff,
                                                ].includes(ticketType),
                                                message: gLang('required'),
                                            },
                                        ]}
                                        extra={gLang(`ticketList.accountExtra.${ticketType}`)}
                                    >
                                        <Select
                                            options={
                                                Array.isArray(
                                                    ticketType === TicketType.WeChatUnfreeze
                                                        ? chooseGameFrozenList
                                                        : chooseGameList
                                                )
                                                    ? (ticketType === TicketType.WeChatUnfreeze
                                                          ? chooseGameFrozenList
                                                          : chooseGameList
                                                      ).map(item => ({
                                                          value: item.id,
                                                          label: item.display,
                                                      }))
                                                    : []
                                            }
                                        />
                                    </Form.Item>
                                )}
                                {ticketType === TicketType.Application && (
                                    <>
                                        <Divider titlePlacement="start">
                                            {gLang('ticketList.adminRecruitFields.sectionPersonal')}
                                        </Divider>
                                        <Form.Item
                                            name="recruitmentRealName"
                                            label={gLang('ticketList.adminRecruitFields.realName')}
                                            extra={`${gLang(
                                                'ticketList.adminRecruit.open.identityNotice'
                                            )} ${gLang(
                                                'ticketList.adminRecruitFields.realNameExtra'
                                            )}`}
                                            rules={[
                                                {
                                                    required: true,
                                                    whitespace: true,
                                                    message: gLang('required'),
                                                },
                                            ]}
                                        >
                                            <Input maxLength={50} />
                                        </Form.Item>
                                        <Form.Item
                                            name="recruitmentQq"
                                            label={gLang('ticketList.adminRecruitFields.qq')}
                                            extra={gLang('ticketList.adminRecruitFields.qqExtra')}
                                            rules={[
                                                {
                                                    required: true,
                                                    message: gLang('required'),
                                                },
                                                {
                                                    pattern: /^\d{5,12}$/,
                                                    message: gLang(
                                                        'ticketList.adminRecruitFields.qqInvalid'
                                                    ),
                                                },
                                            ]}
                                        >
                                            <Input inputMode="numeric" maxLength={12} />
                                        </Form.Item>
                                        <Form.Item
                                            name="recruitmentBirthDate"
                                            label={gLang('ticketList.adminRecruitFields.birthDate')}
                                            extra={gLang(
                                                'ticketList.adminRecruitFields.birthDateExtra'
                                            )}
                                            rules={[
                                                {
                                                    required: true,
                                                    message: gLang('required'),
                                                },
                                                {
                                                    validator: validateAdminRecruitmentBirthDate,
                                                },
                                            ]}
                                        >
                                            <DatePicker
                                                locale={locale}
                                                inputReadOnly
                                                format="YYYY-MM-DD"
                                                disabledDate={current =>
                                                    current &&
                                                    !isAdminRecruitmentAgeEligible(
                                                        current.format('YYYY-MM-DD')
                                                    )
                                                }
                                                style={{ width: '100%' }}
                                            />
                                        </Form.Item>
                                        <Form.Item
                                            name="recruitmentIdLastFour"
                                            label={gLang(
                                                'ticketList.adminRecruitFields.idLastFour'
                                            )}
                                            extra={`${gLang(
                                                'ticketList.adminRecruitFields.idLastFourExtra'
                                            )} ${gLang(
                                                'ticketList.adminRecruit.open.noSensitiveInfo'
                                            )}`}
                                            normalize={value =>
                                                typeof value === 'string'
                                                    ? value.toUpperCase()
                                                    : value
                                            }
                                            rules={[
                                                {
                                                    required: true,
                                                    message: gLang('required'),
                                                },
                                                {
                                                    pattern: /^\d{3}[\dXx]$/,
                                                    message: gLang(
                                                        'ticketList.adminRecruitFields.idLastFourInvalid'
                                                    ),
                                                },
                                            ]}
                                        >
                                            <Input maxLength={4} />
                                        </Form.Item>
                                        <Form.Item
                                            name="recruitmentEducation"
                                            label={gLang(
                                                'ticketList.adminRecruitFields.highestEducation'
                                            )}
                                            extra={gLang(
                                                'ticketList.adminRecruitFields.highestEducationExtra'
                                            )}
                                            rules={[
                                                {
                                                    required: true,
                                                    message: gLang('required'),
                                                },
                                            ]}
                                        >
                                            <Select
                                                placeholder={gLang(
                                                    'ticketList.adminRecruitFields.highestEducationPlaceholder'
                                                )}
                                                options={ADMIN_RECRUITMENT_EDUCATION_OPTIONS.map(
                                                    option => ({
                                                        value: option.value,
                                                        label: gLang(option.labelKey),
                                                    })
                                                )}
                                            />
                                        </Form.Item>
                                        <Divider titlePlacement="start">
                                            {gLang(
                                                'ticketList.adminRecruitFields.sectionExperience'
                                            )}
                                        </Divider>
                                        <Form.Item
                                            name="recruitmentMcExperience"
                                            label={gLang(
                                                'ticketList.adminRecruitFields.mcExperience'
                                            )}
                                            extra={gLang(
                                                'ticketList.adminRecruitFields.mcExperienceExtra'
                                            )}
                                            rules={[
                                                {
                                                    required: true,
                                                    whitespace: true,
                                                    message: gLang('required'),
                                                },
                                            ]}
                                        >
                                            <TextArea autoSize={{ minRows: 3 }} maxLength={2000} />
                                        </Form.Item>
                                        <Form.Item
                                            name="recruitmentSkills"
                                            label={gLang('ticketList.adminRecruitFields.skills')}
                                            extra={gLang(
                                                'ticketList.adminRecruitFields.skillsExtra'
                                            )}
                                            rules={[
                                                {
                                                    required: true,
                                                    whitespace: true,
                                                    message: gLang('required'),
                                                },
                                            ]}
                                        >
                                            <TextArea autoSize={{ minRows: 3 }} maxLength={2000} />
                                        </Form.Item>
                                        <Divider titlePlacement="start">
                                            {gLang(
                                                'ticketList.adminRecruitFields.sectionStatement'
                                            )}
                                        </Divider>
                                        <Form.Item
                                            name="recruitmentPersonalStatement"
                                            label={gLang(
                                                'ticketList.adminRecruitFields.personalStatement'
                                            )}
                                            extra={
                                                <Flex vertical gap="small">
                                                    <Text type="secondary">
                                                        {gLang(
                                                            'ticketList.adminRecruit.open.statementIntro'
                                                        )}{' '}
                                                        {gLang(
                                                            'ticketList.adminRecruit.open.statementRequirements'
                                                        )}
                                                    </Text>
                                                    <Text type="secondary">
                                                        {gLang(
                                                            'ticketList.adminRecruit.open.preRulesPrefix'
                                                        )}
                                                        <Link
                                                            to={
                                                                'https://wiki.easecation.net/EaseCation_Wiki:%E7%8E%A9%E5%AE%B6%E5%AE%88%E5%88%99'
                                                            }
                                                        >
                                                            {gLang(
                                                                'ticketList.adminRecruit.open.preRulesPlayerGuidelines'
                                                            )}
                                                        </Link>
                                                        {gLang(
                                                            'ticketList.adminRecruit.open.preRulesAnd'
                                                        )}
                                                        <Link
                                                            to={
                                                                'https://wiki.easecation.net/EaseCation_Wiki:%E6%80%BB%E5%88%99'
                                                            }
                                                        >
                                                            {gLang(
                                                                'ticketList.adminRecruit.open.preRulesGeneralGuidelines'
                                                            )}
                                                        </Link>
                                                        {gLang(
                                                            'ticketList.adminRecruit.open.preRulesMiddle'
                                                        )}
                                                        <Link
                                                            to={
                                                                'https://wiki.easecation.net/%E9%A6%96%E9%A1%B5'
                                                            }
                                                        >
                                                            {gLang(
                                                                'ticketList.adminRecruit.open.preRulesWiki'
                                                            )}
                                                        </Link>
                                                        {gLang(
                                                            'ticketList.adminRecruit.open.preRulesSuffix'
                                                        )}
                                                    </Text>
                                                    <Text type="secondary">
                                                        {gLang(
                                                            'ticketList.adminRecruit.open.ageLimit'
                                                        )}
                                                    </Text>
                                                    <Text type="danger">
                                                        {gLang('ticketList.adminRecruit.open.noAi')}
                                                    </Text>
                                                    <Text type="secondary">
                                                        {gLang(
                                                            'ticketList.adminRecruitFields.personalStatementSupplement'
                                                        )}
                                                    </Text>
                                                </Flex>
                                            }
                                            rules={[
                                                {
                                                    validator: validateRecruitmentTextOrAttachment,
                                                },
                                            ]}
                                        >
                                            <TextArea autoSize={{ minRows: 6 }} maxLength={10000} />
                                        </Form.Item>
                                        <Divider titlePlacement="start">
                                            {gLang(
                                                'ticketList.adminRecruitFields.sectionWrittenTest'
                                            )}
                                        </Divider>
                                        <Form.Item
                                            name="recruitmentWrittenTest"
                                            label={gLang(
                                                'ticketList.adminRecruitFields.writtenTest'
                                            )}
                                            extra={
                                                <Flex vertical gap="small">
                                                    <Text type="secondary">
                                                        {gLang(
                                                            recruitmentPositionOption!.promptKey
                                                        )}
                                                    </Text>
                                                    <Text type="secondary">
                                                        {gLang(
                                                            'ticketList.adminRecruitFields.writtenTestSupplement'
                                                        )}
                                                    </Text>
                                                </Flex>
                                            }
                                            rules={[
                                                {
                                                    validator: validateRecruitmentTextOrAttachment,
                                                },
                                            ]}
                                        >
                                            <TextArea autoSize={{ minRows: 6 }} maxLength={10000} />
                                        </Form.Item>
                                    </>
                                )}
                                {[
                                    TicketType.ReportPlayer,
                                    TicketType.ReportStaff,
                                    TicketType.Others,
                                ].includes(ticketType) && (
                                    <AccountMatchingFormItem
                                        name="target"
                                        label={gLang('ticketList.target.' + ticketType)}
                                        extra={gLang(`ticketList.targetExtra.${ticketType}`)}
                                        required={![TicketType.Others].includes(ticketType)}
                                        requiredMessage={gLang('required')}
                                        chooseFieldName={
                                            [TicketType.ReportPlayer, TicketType.Others].includes(
                                                ticketType
                                            )
                                                ? 'targetChoose'
                                                : undefined
                                        }
                                        chooseRequired={[TicketType.ReportPlayer].includes(
                                            ticketType
                                        )}
                                        placeholder={gLang('ticketList.target.' + ticketType)}
                                    />
                                )}
                                {[TicketType.ReportPlayer].includes(ticketType) && (
                                    <Row>
                                        <Col span={12}>
                                            <Form.Item
                                                name="happened_at_date"
                                                label={gLang('ticketList.happenedDate')}
                                                extra={gLang(`ticketList.happenedDateExtra`)}
                                                rules={[
                                                    {
                                                        required: true,
                                                        message: gLang('required'),
                                                    },
                                                ]}
                                            >
                                                <DatePicker
                                                    locale={locale}
                                                    inputReadOnly={true}
                                                    disabledDate={current =>
                                                        current && current > dayjs().endOf('day')
                                                    }
                                                />
                                            </Form.Item>
                                        </Col>
                                        <Col span={12}>
                                            <Form.Item
                                                name="happened_at_time"
                                                label={gLang('ticketList.happenedTime')}
                                                rules={[
                                                    {
                                                        required: true,
                                                        message: gLang('required'),
                                                    },
                                                ]}
                                            >
                                                <TimePicker
                                                    locale={locale}
                                                    inputReadOnly={true}
                                                    format={'HH:mm'}
                                                    minuteStep={5}
                                                />
                                            </Form.Item>
                                        </Col>
                                    </Row>
                                )}
                                {[TicketType.ReportPlayer].includes(ticketType) && (
                                    <Form.Item
                                        name="violationCategory"
                                        label={gLang('ticketList.rpFields.violationCategory')}
                                        rules={[
                                            {
                                                required: true,
                                                message: gLang('required'),
                                            },
                                        ]}
                                    >
                                        <Select
                                            placeholder={gLang(
                                                'ticketList.rpFields.violationCategoryPlaceholder'
                                            )}
                                            onChange={value => {
                                                if (value !== 'cheat') {
                                                    form.setFieldValue('cheatSignals', undefined);
                                                }
                                            }}
                                        >
                                            {RP_VIOLATION_CATEGORIES.map(item => (
                                                <Option key={item.key} value={item.key}>
                                                    {item.name}
                                                </Option>
                                            ))}
                                        </Select>
                                    </Form.Item>
                                )}
                                {[TicketType.ReportPlayer].includes(ticketType) &&
                                    rpViolationCategory === 'cheat' && (
                                        <Form.Item
                                            name="cheatSignals"
                                            label={gLang('ticketList.rpFields.cheatSignals')}
                                            extra={gLang('ticketList.rpFields.cheatSignalsExtra')}
                                            rules={[
                                                {
                                                    required: true,
                                                    message: gLang('required'),
                                                    type: 'array',
                                                },
                                            ]}
                                        >
                                            <Select
                                                mode="multiple"
                                                placeholder={gLang(
                                                    'ticketList.rpFields.cheatSignalsPlaceholder'
                                                )}
                                            >
                                                {RP_CHEAT_SIGNALS.map(item => (
                                                    <Option key={item.key} value={item.key}>
                                                        {item.name}
                                                    </Option>
                                                ))}
                                            </Select>
                                        </Form.Item>
                                    )}
                                {[TicketType.ReportPlayer].includes(ticketType) && (
                                    <Form.Item
                                        name="evidenceType"
                                        label={gLang('ticketList.rpFields.evidenceType')}
                                        rules={[
                                            {
                                                required: true,
                                                message: gLang('required'),
                                            },
                                        ]}
                                    >
                                        <Select
                                            placeholder={gLang(
                                                'ticketList.rpFields.evidenceTypePlaceholder'
                                            )}
                                            onChange={value => {
                                                if (value !== 'replay') {
                                                    form.setFieldValue('replayCode', undefined);
                                                }
                                                if (value !== 'video') {
                                                    form.setFieldValue('videoUrl', undefined);
                                                }
                                            }}
                                        >
                                            {RP_EVIDENCE_TYPES.map(item => (
                                                <Option key={item.key} value={item.key}>
                                                    {item.name}
                                                </Option>
                                            ))}
                                        </Select>
                                    </Form.Item>
                                )}
                                {[TicketType.ReportPlayer].includes(ticketType) &&
                                    rpEvidenceType === 'replay' && (
                                        <Form.Item
                                            name="replayCode"
                                            label={gLang('ticketList.rpFields.replayCode')}
                                            rules={[
                                                {
                                                    required: true,
                                                    message: gLang('required'),
                                                },
                                            ]}
                                        >
                                            <Input
                                                placeholder={gLang(
                                                    'ticketList.rpFields.replayCodePlaceholder'
                                                )}
                                            />
                                        </Form.Item>
                                    )}
                                {[TicketType.ReportPlayer].includes(ticketType) &&
                                    rpEvidenceType === 'video' && (
                                        <Form.Item
                                            name="videoUrl"
                                            label={gLang('ticketList.rpFields.videoUrl')}
                                            rules={[
                                                {
                                                    required: true,
                                                    message: gLang('required'),
                                                },
                                                {
                                                    type: 'url',
                                                    message: gLang(
                                                        'ticketList.rpFields.videoUrlInvalid'
                                                    ),
                                                },
                                            ]}
                                        >
                                            <Input
                                                placeholder={gLang(
                                                    'ticketList.rpFields.videoUrlPlaceholder'
                                                )}
                                            />
                                        </Form.Item>
                                    )}
                                {[TicketType.ReportPlayer].includes(ticketType) && (
                                    <Form.Item
                                        name="sceneSummary"
                                        label={gLang('ticketList.rpFields.sceneSummary')}
                                        rules={[
                                            {
                                                required: true,
                                                message: gLang('required'),
                                            },
                                        ]}
                                    >
                                        <TextArea
                                            placeholder={gLang(
                                                'ticketList.rpFields.sceneSummaryPlaceholder'
                                            )}
                                            autoSize={{ minRows: 2 }}
                                        />
                                    </Form.Item>
                                )}
                                {[TicketType.ReportPlayer].includes(ticketType) && (
                                    <Form.Item
                                        name="gameMode"
                                        label={gLang('ticketList.gameMode')}
                                        extra={gLang('ticketList.gameModeExtra')}
                                        rules={[
                                            {
                                                required: true,
                                                message: gLang('required'),
                                            },
                                        ]}
                                    >
                                        <Select placeholder={gLang('ticketList.selectGameMode')}>
                                            {GAME_MODES.map(mode => (
                                                <Option key={mode.key} value={mode.key}>
                                                    {mode.name}
                                                </Option>
                                            ))}
                                        </Select>
                                    </Form.Item>
                                )}
                                {[
                                    TicketType.Others,
                                    TicketType.Consultation,
                                    TicketType.Suggestion,
                                ].includes(ticketType) && (
                                    <Form.Item
                                        name="title"
                                        label={gLang('ticketList.newTitle')}
                                        extra={gLang(`ticketList.newTitleIntro`)}
                                        rules={[
                                            {
                                                required: true,
                                                message: gLang('required'),
                                            },
                                            {
                                                max: 20,
                                                message: gLang('ticketList.titleTooLong'),
                                            },
                                        ]}
                                    >
                                        <Input maxLength={20} showCount />
                                    </Form.Item>
                                )}
                                {quickInsertConfig[ticketType] && (
                                    <>
                                        {ticketType === TicketType.MediaEvents ? (
                                            <>
                                                <Form.Item
                                                    name="activity"
                                                    label={gLang('ticketList.activity')}
                                                    extra={gLang('ticketList.activityCardIntro')}
                                                    rules={[
                                                        {
                                                            required: true,
                                                            message: gLang('required'),
                                                        },
                                                    ]}
                                                    hidden
                                                >
                                                    <Input />
                                                </Form.Item>
                                                {!shouldHideMeActivitySelector && (
                                                    <div style={{ marginBottom: 16 }}>
                                                        <Paragraph
                                                            style={{
                                                                marginBottom: 10,
                                                                fontWeight: 600,
                                                                fontSize: 'var(--ec-font-sm)',
                                                            }}
                                                        >
                                                            {gLang('ticketList.activity')}
                                                        </Paragraph>
                                                        <Row gutter={[12, 12]}>
                                                            {(
                                                                [
                                                                    'ECNET_LIKE',
                                                                    'ECXHS_POST',
                                                                    'CLOUD_MATERIAL',
                                                                    'OTHER',
                                                                ]
                                                                    .filter(
                                                                        key =>
                                                                            quickInsertConfig[
                                                                                TicketType
                                                                                    .MediaEvents
                                                                            ]?.[key]
                                                                    )
                                                                    .map(key => [
                                                                        key,
                                                                        quickInsertConfig[
                                                                            TicketType.MediaEvents
                                                                        ]?.[key] as QuickInsertItem,
                                                                    ]) as Array<
                                                                    [string, QuickInsertItem]
                                                                >
                                                            ).map(([key, item]) => {
                                                                const cardMeta =
                                                                    MEDIA_EVENT_CARD_META[key] ?? {
                                                                        icon: <UploadOutlined />,
                                                                        color: '#1677ff',
                                                                        shadow: 'rgba(22, 119, 255, 0.25)',
                                                                        summaryKey:
                                                                            'ticketList.activityIntro',
                                                                    };
                                                                const isSelected =
                                                                    selectedQuickInsert === key;
                                                                return (
                                                                    <Col
                                                                        key={key}
                                                                        xs={24}
                                                                        sm={12}
                                                                        md={12}
                                                                    >
                                                                        <button
                                                                            type="button"
                                                                            aria-pressed={
                                                                                isSelected
                                                                            }
                                                                            onClick={() =>
                                                                                handleQuickInsertChange(
                                                                                    key
                                                                                )
                                                                            }
                                                                            className={`${styles.mediaCard} ${isDark ? styles.mediaCardDark : ''} ${isSelected ? styles.mediaCardSelected : ''}`}
                                                                            style={
                                                                                {
                                                                                    ['--media-accent' as any]:
                                                                                        cardMeta.color,
                                                                                    ['--media-shadow' as any]:
                                                                                        cardMeta.shadow,
                                                                                } as React.CSSProperties
                                                                            }
                                                                        >
                                                                            <div
                                                                                className={
                                                                                    styles.mediaCardIcon
                                                                                }
                                                                                style={{
                                                                                    background:
                                                                                        cardMeta.color,
                                                                                    boxShadow: `0 4px 12px ${cardMeta.shadow}`,
                                                                                }}
                                                                            >
                                                                                {cardMeta.icon}
                                                                            </div>
                                                                            <div
                                                                                className={
                                                                                    styles.mediaCardContent
                                                                                }
                                                                            >
                                                                                <div
                                                                                    className={
                                                                                        styles.mediaCardTitle
                                                                                    }
                                                                                >
                                                                                    {gLang(
                                                                                        item.titleKey
                                                                                    )}
                                                                                </div>
                                                                                <div
                                                                                    className={
                                                                                        styles.mediaCardDesc
                                                                                    }
                                                                                >
                                                                                    {gLang(
                                                                                        cardMeta.summaryKey
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        </button>
                                                                    </Col>
                                                                );
                                                            })}
                                                        </Row>
                                                    </div>
                                                )}
                                            </>
                                        ) : (
                                            <Form.Item
                                                name="activity"
                                                label={gLang('ticketList.activity')}
                                                extra={gLang(`ticketList.activityIntro`)}
                                                rules={undefined}
                                            >
                                                <Select onChange={handleQuickInsertChange}>
                                                    {Object.entries(
                                                        quickInsertConfig[ticketType] || {}
                                                    ).map(([key, item]) => (
                                                        <Option key={key} value={key}>
                                                            {gLang(item.titleKey)}
                                                        </Option>
                                                    ))}
                                                </Select>
                                            </Form.Item>
                                        )}
                                        {shouldShowMeActivityFormFields &&
                                            selectedQuickInsert &&
                                            quickInsertConfig[ticketType]?.[
                                                selectedQuickInsert
                                            ]?.extraFields?.map(field => {
                                                if (field.name === 'cloudMaterialPrice') {
                                                    return null;
                                                }
                                                // 根据autoType决定使用哪种组件
                                                if (field.autoType === 'accountMatch') {
                                                    return (
                                                        <AccountMatchingFormItem
                                                            key={field.name}
                                                            name={field.name}
                                                            label={gLang(field.labelKey)}
                                                            extra={
                                                                field.placeholderKey
                                                                    ? gLang(field.placeholderKey)
                                                                    : undefined
                                                            }
                                                            required={field.required}
                                                            requiredMessage={gLang('required')}
                                                            chooseFieldName="choose"
                                                            chooseRequired={field.required}
                                                            chooseRequiredMessage={gLang(
                                                                'required'
                                                            )}
                                                        />
                                                    );
                                                }
                                                if (field.inputType === 'textarea') {
                                                    return (
                                                        <Form.Item
                                                            key={field.name}
                                                            name={field.name}
                                                            label={gLang(field.labelKey)}
                                                            rules={
                                                                field.required
                                                                    ? [
                                                                          {
                                                                              required: true,
                                                                              message:
                                                                                  gLang('required'),
                                                                          },
                                                                      ]
                                                                    : undefined
                                                            }
                                                        >
                                                            <TextArea
                                                                autoSize={{ minRows: 2 }}
                                                                placeholder={
                                                                    field.placeholderKey
                                                                        ? gLang(
                                                                              field.placeholderKey
                                                                          )
                                                                        : undefined
                                                                }
                                                            />
                                                        </Form.Item>
                                                    );
                                                }
                                                if (field.inputType === 'select') {
                                                    return (
                                                        <Form.Item
                                                            key={field.name}
                                                            name={field.name}
                                                            label={gLang(field.labelKey)}
                                                            rules={
                                                                field.required
                                                                    ? [
                                                                          {
                                                                              required: true,
                                                                              message:
                                                                                  gLang('required'),
                                                                          },
                                                                      ]
                                                                    : undefined
                                                            }
                                                        >
                                                            <Select
                                                                placeholder={gLang('required')}
                                                                onChange={value => {
                                                                    if (
                                                                        field.name ===
                                                                            'cloudMaterialPurchaseMethod' &&
                                                                        value !== 'ec_coin' &&
                                                                        value !== 'voucher'
                                                                    ) {
                                                                        form.setFieldValue(
                                                                            'cloudMaterialPrice',
                                                                            undefined
                                                                        );
                                                                    }
                                                                }}
                                                            >
                                                                {field.options?.map(option => (
                                                                    <Option
                                                                        key={option.value}
                                                                        value={option.value}
                                                                    >
                                                                        {gLang(option.labelKey)}
                                                                    </Option>
                                                                ))}
                                                            </Select>
                                                        </Form.Item>
                                                    );
                                                }
                                                if (field.inputType === 'number') {
                                                    return (
                                                        <Form.Item
                                                            key={field.name}
                                                            name={field.name}
                                                            label={gLang(field.labelKey)}
                                                        >
                                                            <InputNumber
                                                                min={field.min}
                                                                style={{ width: '100%' }}
                                                                placeholder={
                                                                    field.placeholderKey
                                                                        ? gLang(
                                                                              field.placeholderKey
                                                                          )
                                                                        : undefined
                                                                }
                                                            />
                                                        </Form.Item>
                                                    );
                                                }

                                                return (
                                                    <Form.Item
                                                        key={field.name}
                                                        name={field.name}
                                                        label={gLang(field.labelKey)}
                                                        rules={
                                                            field.required
                                                                ? [
                                                                      {
                                                                          required: true,
                                                                          message:
                                                                              gLang('required'),
                                                                      },
                                                                  ]
                                                                : undefined
                                                        }
                                                    >
                                                        <Input
                                                            placeholder={
                                                                field.placeholderKey
                                                                    ? gLang(field.placeholderKey)
                                                                    : undefined
                                                            }
                                                            disabled={field.lock || false}
                                                        />
                                                    </Form.Item>
                                                );
                                            })}
                                        {shouldShowMeActivityFormFields &&
                                            selectedQuickInsert === 'CLOUD_MATERIAL' &&
                                            (cloudMaterialPurchaseMethod === 'ec_coin' ||
                                                cloudMaterialPurchaseMethod === 'voucher') && (
                                                <Form.Item
                                                    name="cloudMaterialPrice"
                                                    label={gLang('ticketList.cloudMaterialPrice')}
                                                    rules={
                                                        cloudMaterialPurchaseMethod === 'ec_coin'
                                                            ? [
                                                                  {
                                                                      required: true,
                                                                      message: gLang('required'),
                                                                  },
                                                                  {
                                                                      type: 'number',
                                                                      min: CLOUD_MATERIAL_EC_COIN_MIN_PRICE,
                                                                      message: gLang(
                                                                          'ticketList.cloudMaterialEcCoinPriceMinError'
                                                                      ),
                                                                  },
                                                              ]
                                                            : [
                                                                  {
                                                                      required: true,
                                                                      message: gLang('required'),
                                                                  },
                                                              ]
                                                    }
                                                >
                                                    <InputNumber
                                                        min={
                                                            cloudMaterialPurchaseMethod ===
                                                            'ec_coin'
                                                                ? CLOUD_MATERIAL_EC_COIN_MIN_PRICE
                                                                : 0
                                                        }
                                                        style={{ width: '100%' }}
                                                        placeholder={gLang(
                                                            'ticketList.cloudMaterialPricePlaceholder'
                                                        )}
                                                    />
                                                </Form.Item>
                                            )}
                                        {shouldShowMeActivityFormFields &&
                                            selectedQuickInsert &&
                                            quickInsertConfig[ticketType]?.[selectedQuickInsert]
                                                ?.noteKey && (
                                                <Paragraph type="secondary">
                                                    {gLang(
                                                        quickInsertConfig[ticketType]?.[
                                                            selectedQuickInsert
                                                        ]?.noteKey as string
                                                    )}
                                                </Paragraph>
                                            )}
                                    </>
                                )}
                                {shouldShowMeActivityFormFields &&
                                    ![TicketType.ReportPlayer, TicketType.Application].includes(
                                        ticketType
                                    ) && (
                                        <>
                                            <Form.Item
                                                name="details"
                                                label={
                                                    ticketType === TicketType.MediaEvents
                                                        ? gLang('ticketList.extraSupplement')
                                                        : gLang('ticketList.remark')
                                                }
                                                extra={gLang(
                                                    `ticketList.detailsExtra.${ticketType}`
                                                )}
                                            >
                                                <TextArea
                                                    autoSize={{ minRows: 2 }}
                                                    onChange={e => {
                                                        const textarea =
                                                            e.target as HTMLTextAreaElement;
                                                        textarea.style.height = 'auto';
                                                        textarea.style.height = `${textarea.scrollHeight + 24}px`;
                                                    }}
                                                />
                                            </Form.Item>
                                        </>
                                    )}
                                {shouldShowMeActivityFormFields &&
                                    shouldShowDisputeAgreement &&
                                    disputeAgreementCopy && (
                                        <Alert
                                            type="warning"
                                            showIcon
                                            style={{ marginBottom: 16 }}
                                            message={disputeAgreementCopy.title}
                                            description={
                                                <div>
                                                    {disputeAgreementCopy.items.map(item => (
                                                        <Paragraph
                                                            key={item}
                                                            style={{ marginBottom: 6 }}
                                                        >
                                                            · {item}
                                                        </Paragraph>
                                                    ))}
                                                    <Form.Item
                                                        name="judgementConsent"
                                                        valuePropName="checked"
                                                        style={{ marginBottom: 0, marginTop: 8 }}
                                                        rules={[
                                                            {
                                                                validator: (_, value) =>
                                                                    value
                                                                        ? Promise.resolve()
                                                                        : Promise.reject(
                                                                              new Error(
                                                                                  '请先阅读并同意该承诺'
                                                                              )
                                                                          ),
                                                            },
                                                        ]}
                                                    >
                                                        <Checkbox>
                                                            {disputeAgreementCopy.checkbox}
                                                        </Checkbox>
                                                    </Form.Item>
                                                </div>
                                            }
                                        />
                                    )}
                                {shouldShowMeActivityFormFields && (
                                    <>
                                        {ticketType === TicketType.Application && (
                                            <Divider titlePlacement="start">
                                                {gLang(
                                                    'ticketList.adminRecruitFields.sectionAttachments'
                                                )}
                                            </Divider>
                                        )}
                                        <Form.Item
                                            label={gLang('ticketList.attachments')}
                                            extra={attachmentExtraText}
                                            name="files"
                                            rules={[
                                                {
                                                    required: [
                                                        TicketType.ResendProduct,
                                                        TicketType.ReportPlayer,
                                                        TicketType.MediaEvents,
                                                    ].includes(ticketType),
                                                    message: gLang('required'),
                                                },
                                            ]}
                                            valuePropName="fileList"
                                            getValueFromEvent={e =>
                                                Array.isArray(e) ? e : e?.fileList || []
                                            }
                                        >
                                            <Upload {...uploadProps}>
                                                <Button
                                                    icon={<UploadOutlined />}
                                                    loading={isUploading}
                                                    disabled={isUploading}
                                                >
                                                    {isUploading
                                                        ? gLang('files.uploadingText')
                                                        : gLang('files.btn')}
                                                </Button>
                                            </Upload>
                                        </Form.Item>
                                        {ticketType === TicketType.Application && (
                                            <Alert
                                                className={styles.recruitmentFollowUpNotice}
                                                type="info"
                                                showIcon
                                                message={gLang(
                                                    'ticketList.adminRecruitFields.followUpNoticeTitle'
                                                )}
                                                description={gLang(
                                                    'ticketList.adminRecruitFields.followUpNoticeDescription'
                                                )}
                                            />
                                        )}
                                        <Form.Item>
                                            <Flex wrap gap="small">
                                                {ticketType === TicketType.Application && (
                                                    <Button
                                                        onClick={() => goToRecruitmentStep(0)}
                                                        disabled={
                                                            isFormDisabled || isSubmitFlowLocked
                                                        }
                                                    >
                                                        {gLang(
                                                            'ticketList.adminRecruitFields.backToRoles'
                                                        )}
                                                    </Button>
                                                )}
                                                <Button
                                                    type="primary"
                                                    onClick={handleSubmitClick}
                                                    disabled={
                                                        isUploading ||
                                                        isSubmitBtnDisabled ||
                                                        isFormDisabled ||
                                                        isSubmitFlowLocked
                                                    }
                                                >
                                                    {ticketType === TicketType.Application
                                                        ? gLang(
                                                              'ticketList.adminRecruitFields.submitApplication'
                                                          )
                                                        : submitBtnText}
                                                </Button>
                                                <Button
                                                    onClick={handleClear}
                                                    disabled={isFormDisabled || isSubmitFlowLocked}
                                                >
                                                    {gLang('ticketList.clear')}
                                                </Button>
                                            </Flex>
                                            {/* ME工单媒体账号状态提示 */}
                                            {ticketType === TicketType.MediaEvents &&
                                                selectedQuickInsert !== 'CLOUD_MATERIAL' &&
                                                selectedQuickInsert !== 'ECXHS_POST' &&
                                                mediaStatusError && (
                                                    <div style={{ marginTop: '8px' }}>
                                                        {mediaStatusError ===
                                                            'no_media_account' && (
                                                            <div
                                                                style={{
                                                                    color: '#ff4d4f',
                                                                    fontSize: 'var(--ec-font-sm)',
                                                                }}
                                                            >
                                                                {gLang(
                                                                    'ticketList.mediaStatusError.noMediaAccount'
                                                                )}
                                                                <Link
                                                                    to="/media"
                                                                    style={{
                                                                        marginLeft: '8px',
                                                                        color: '#1890ff',
                                                                    }}
                                                                >
                                                                    {gLang(
                                                                        'ticketList.mediaStatusError.goToMediaCenter'
                                                                    )}
                                                                </Link>
                                                            </div>
                                                        )}
                                                        {mediaStatusError ===
                                                            'invalid_media_status' && (
                                                            <div
                                                                style={{
                                                                    color: '#ff4d4f',
                                                                    fontSize: 'var(--ec-font-sm)',
                                                                }}
                                                            >
                                                                {gLang(
                                                                    'ticketList.mediaStatusError.invalidMediaStatus'
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                        </Form.Item>
                                    </>
                                )}
                            </>
                        )}
                    </Form>
                </Typography>
            )}
        </>
    );
};

export default TicketForm;
