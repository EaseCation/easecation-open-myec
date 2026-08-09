import React, { useEffect, useMemo, useState } from 'react';
import {
    App,
    Button,
    Card,
    Checkbox,
    Empty,
    Form,
    Grid,
    Input,
    Pagination,
    Segmented,
    Select,
    Skeleton,
    Space,
    Tag,
    Typography,
} from 'antd';
import {
    BellOutlined,
    CheckCircleFilled,
    CloseCircleFilled,
    MinusCircleFilled,
    SettingOutlined,
    TeamOutlined,
    UsergroupAddOutlined,
} from '@ant-design/icons';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { fetchData } from '@common/axiosConfig';
import usePageTitle from '@common/hooks/usePageTitle';
import {
    PageGuideCard,
    PageGuideSteps,
    PageHeader,
    PageShell,
} from '@common/components/PageLayout';
import { useTheme } from '@common/contexts/ThemeContext';
import FeedbackSettingsModal from '../feedback/components/FeedbackSettingsModal';
import PublicMaterialSubmissionNoticeModal from './components/PublicMaterialSubmissionNoticeModal';
import JudgementConsentBadge from '@common/components/Judgement/JudgementConsentBadge';
import { JUDGEMENT_STATUS_TAG_COLOR } from '@common/components/Judgement/judgementStatusColor';
import { gLang } from '@common/language';
import { PlayerBindListData } from '@ecuc/shared/types/player.types';
import {
    JudgementCasePublicDto,
    JudgementCaseDetailDto,
    JudgementJuryEligibilityDto,
    JudgementJuryQualificationKey,
    JudgementJuryQualificationStatus,
    JudgementCaseStatus,
    JoinJudgementWitnessRequest,
} from '@ecuc/shared/types/judgement.types';
import './Judgement.css';
import { ResponsiveModal } from '@common/components/Overlay';

const { Paragraph, Text } = Typography;
const { useBreakpoint } = Grid;
const jLang = (path: string) => gLang(`judgement.consent.${path}`);
const judgementLang = (path: string) => gLang(`judgement.${path}`);
const JUDGEMENT_PRODUCT_NAME = '公开裁议厅';
const JUDGEMENT_LIST_PAGE_SIZE = 10;
type JuryQualificationKey = JudgementJuryQualificationKey;
type JuryQualificationStatus = JudgementJuryQualificationStatus;

const JURY_QUALIFICATION_ITEMS: Array<{ key: JuryQualificationKey; text: string }> = [
    {
        key: 'bindingChange',
        text: 'OpenID 最近 30 天内没有任何 EC 账号绑定或解绑记录。',
    },
    {
        key: 'level',
        text: '至少一个当前绑定的 ECID 账号等级超过 100 级。',
    },
    {
        key: 'activePunishment',
        text: '当前所有绑定 ECID 账号没有生效处罚。',
    },
    {
        key: 'violationCount',
        text: '绑定的所有 ECID 违规次数较少（按平均次数和单账号上限综合判断）。',
    },
];
const WITNESS_PLEDGE_ITEMS = [
    '我确认受当事人邀请，以对应一方协同见证身份参与本案。',
    '我提交的证据、说明、链接应真实、完整，不得伪造或误导。',
    '我同意自己提交的内容会以脱敏形式展示在公开裁议记录中。',
    '我不会公开他人 ECID、OpenID、昵称、隐私信息或无关个人信息。',
    '我理解协同见证人不能参与本案陪审投票，且可自行退出或被邀请方/管理员移除。',
];

const JURY_QUALIFICATION_ORDER = JURY_QUALIFICATION_ITEMS.map(item => item.key);

const getFailedJuryQualificationKey = (
    notice?: string | null
): JuryQualificationKey | 'pending' | null => {
    if (!notice) return 'pending';
    if (/暂时无法核验|正在读取/.test(notice)) return 'pending';
    if (/绑定 ECID/.test(notice)) return 'level';
    if (/绑定或解绑/.test(notice)) return 'bindingChange';
    if (/等级/.test(notice)) return 'level';
    if (/生效处罚/.test(notice)) return 'activePunishment';
    if (/违规次数/.test(notice)) return 'violationCount';
    return null;
};

const getJuryQualificationStatus = (
    itemKey: JuryQualificationKey,
    eligibility: JudgementJuryEligibilityDto | null,
    loading: boolean
): JuryQualificationStatus => {
    if (loading || !eligibility) return 'pending';
    if (eligibility.qualificationChecks) return eligibility.qualificationChecks[itemKey];
    if (eligibility.juryEligible) return 'pass';
    const failedKey = getFailedJuryQualificationKey(eligibility.notice);
    if (!failedKey || failedKey === 'pending') return 'pending';
    const currentIndex = JURY_QUALIFICATION_ORDER.indexOf(itemKey);
    const failedIndex = JURY_QUALIFICATION_ORDER.indexOf(failedKey);
    if (currentIndex < failedIndex) return 'pass';
    if (currentIndex === failedIndex) return 'fail';
    return 'pending';
};

const JuryQualificationList: React.FC<{
    eligibility: JudgementJuryEligibilityDto | null;
    loading: boolean;
}> = ({ eligibility, loading }) => (
    <div className="ec-judgement-jury-checklist">
        {JURY_QUALIFICATION_ITEMS.map(item => {
            const status = getJuryQualificationStatus(item.key, eligibility, loading);
            const Icon =
                status === 'pass'
                    ? CheckCircleFilled
                    : status === 'fail'
                      ? CloseCircleFilled
                      : MinusCircleFilled;
            const statusText =
                status === 'pass' ? '已满足' : status === 'fail' ? '未满足' : '待确认';
            return (
                <div className={`ec-judgement-jury-check-item is-${status}`} key={item.key}>
                    <Icon className="ec-judgement-jury-check-icon" />
                    <Text>{item.text}</Text>
                    <Tag bordered={false}>{statusText}</Tag>
                </div>
            );
        })}
    </div>
);

type CaseListResponse = {
    EPF_code: number;
    list: JudgementCasePublicDto[];
    total: number;
};
type JuryEligibilityResponse = JudgementJuryEligibilityDto & { EPF_code: number };
type JoinWitnessResponse = JudgementCaseDetailDto & { EPF_code: number };

const STATUS_TEXT: Record<JudgementCaseStatus, string> = {
    [JudgementCaseStatus.Evidence]: '冷静举证期',
    [JudgementCaseStatus.Debate]: '自由辩论期',
    [JudgementCaseStatus.PendingJudgement]: '等待终判',
    [JudgementCaseStatus.Published]: '已公示',
    [JudgementCaseStatus.ForceClosed]: '已关闭',
};

const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
});

const formatTime = (value: string) => dateFormatter.format(new Date(value));

const votePercent = (item: JudgementCasePublicDto) => {
    const total = item.voteSummary.total || 0;
    if (!total) return 0;
    return Math.round((item.voteSummary.violation / total) * 100);
};

const nextDeadlineText = (item: JudgementCasePublicDto) => {
    if (item.currentStage === JudgementCaseStatus.Evidence)
        return `举证截止 ${formatTime(item.evidenceDeadline)}`;
    if (item.currentStage === JudgementCaseStatus.Debate)
        return `辩论截止 ${formatTime(item.debateDeadline)}`;
    if (item.currentStage === JudgementCaseStatus.Published)
        return `公示到期 ${formatTime(item.publishUntil)}`;
    return '等待管理员终判';
};

const JudgementList: React.FC = () => {
    usePageTitle(JUDGEMENT_PRODUCT_NAME);
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { getThemeColor } = useTheme();
    const [joinForm] = Form.useForm<JoinJudgementWitnessRequest>();
    const { message: messageApi } = App.useApp();
    const [loading, setLoading] = useState(false);
    const [juryLoading, setJuryLoading] = useState(false);
    const [joining, setJoining] = useState(false);
    const [cases, setCases] = useState<JudgementCasePublicDto[]>([]);
    const [caseTotal, setCaseTotal] = useState(0);
    const [juryEligibility, setJuryEligibility] = useState<JudgementJuryEligibilityDto | null>(
        null
    );
    const [statusFilter, setStatusFilter] = useState<string>('ALL');
    const [sortBy, setSortBy] = useState<'votes' | 'replies' | 'newest'>('newest');
    const [currentPage, setCurrentPage] = useState(1);
    const [processModalOpen, setProcessModalOpen] = useState(false);
    const [juryModalOpen, setJuryModalOpen] = useState(false);
    const [witnessModalOpen, setWitnessModalOpen] = useState(false);
    const [settingsModalOpen, setSettingsModalOpen] = useState(false);
    const [publicMaterialNoticeOpen, setPublicMaterialNoticeOpen] = useState(false);
    const [ecList, setEcList] = useState<PlayerBindListData[]>([]);
    const [ecListLoading, setEcListLoading] = useState(false);

    const loadCases = async () => {
        setLoading(true);
        try {
            const pageSize = 50;
            let page = 1;
            let total = 0;
            let allCases: JudgementCasePublicDto[] = [];

            while (true) {
                const response = await fetchData<CaseListResponse>({
                    url: '/judgement/cases',
                    method: 'GET',
                    data: {
                        // 用户端排序在前端完成；这里按创建时间分页拉取当前可见案件全集
                        sortBy: 'createdAt',
                        sortOrder: 'desc',
                        page,
                        pageSize,
                    },
                });
                if (response.EPF_code !== 200) break;

                const list = response.list || [];
                total = response.total ?? list.length;
                allCases = [...allCases, ...list];

                if (allCases.length >= total || list.length < pageSize) {
                    break;
                }
                page += 1;
            }

            setCases(allCases);
            setCaseTotal(total);
        } finally {
            setLoading(false);
        }
    };

    const loadJuryEligibility = async () => {
        setJuryLoading(true);
        try {
            const response = await fetchData<JuryEligibilityResponse>({
                url: '/judgement/jury-eligibility',
                method: 'GET',
            });
            if (response.EPF_code === 200) {
                setJuryEligibility(response);
            }
        } catch {
            setJuryEligibility({
                juryEligible: false,
                actorEcid: null,
                notice: '登录后可查看你的陪审投票资格。',
                checkedAt: new Date().toISOString(),
                qualificationChecks: {
                    bindingChange: 'pending',
                    level: 'pending',
                    activePunishment: 'pending',
                    violationCount: 'pending',
                },
            });
        } finally {
            setJuryLoading(false);
        }
    };

    useEffect(() => {
        loadCases();
        loadJuryEligibility();
    }, []);

    useEffect(() => {
        if (searchParams.get('jury') !== '1') {
            return;
        }

        setJuryModalOpen(true);
        const nextSearchParams = new URLSearchParams(searchParams);
        nextSearchParams.delete('jury');
        setSearchParams(nextSearchParams, { replace: true });
    }, [searchParams, setSearchParams]);

    useEffect(() => {
        if (!witnessModalOpen) return;
        setEcListLoading(true);
        fetchData({
            url: '/ec/list',
            method: 'GET',
            data: {},
            setData: (data: PlayerBindListData[]) => {
                const list = data || [];
                setEcList(list);
                if (list.length === 1) {
                    joinForm.setFieldValue('ecid', list[0].ecid);
                }
            },
        }).finally(() => setEcListLoading(false));
    }, [joinForm, witnessModalOpen]);

    const joinWitness = async (values: JoinJudgementWitnessRequest) => {
        setJoining(true);
        try {
            const response = await fetchData<JoinWitnessResponse>({
                url: '/judgement/witness/join',
                method: 'POST',
                data: {
                    inviteCode: values.inviteCode.trim(),
                    ecid: values.ecid,
                    pledgeAccepted: Boolean(values.pledgeAccepted),
                },
            });
            if (response.EPF_code === 200) {
                messageApi.success('已加入协同见证');
                joinForm.resetFields();
                setWitnessModalOpen(false);
                navigate(`/judgement/${response.case.id}`);
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '加入协同见证失败');
        } finally {
            setJoining(false);
        }
    };

    const filteredCases = useMemo(() => {
        let result = cases;
        if (statusFilter !== 'ALL') {
            result = cases.filter(item => item.currentStage === statusFilter);
        }

        // 排序
        if (sortBy === 'votes') {
            result = [...result].sort((a, b) => b.voteSummary.total - a.voteSummary.total);
        } else if (sortBy === 'replies') {
            result = [...result].sort((a, b) => b.messageCount - a.messageCount);
        } else {
            result = [...result].sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
        }

        return result;
    }, [cases, statusFilter, sortBy]);

    const paginatedCases = useMemo(() => {
        const start = (currentPage - 1) * JUDGEMENT_LIST_PAGE_SIZE;
        return filteredCases.slice(start, start + JUDGEMENT_LIST_PAGE_SIZE);
    }, [currentPage, filteredCases]);

    useEffect(() => {
        setCurrentPage(1);
    }, [statusFilter, sortBy]);

    useEffect(() => {
        const maxPage = Math.max(1, Math.ceil(filteredCases.length / JUDGEMENT_LIST_PAGE_SIZE));
        if (currentPage > maxPage) {
            setCurrentPage(maxPage);
        }
    }, [currentPage, filteredCases.length]);

    const stageCounts = useMemo(() => {
        const counts: Record<JudgementCaseStatus, number> = {
            [JudgementCaseStatus.Evidence]: 0,
            [JudgementCaseStatus.Debate]: 0,
            [JudgementCaseStatus.PendingJudgement]: 0,
            [JudgementCaseStatus.Published]: 0,
            [JudgementCaseStatus.ForceClosed]: 0,
        };
        cases.forEach(item => {
            counts[item.currentStage] += 1;
        });
        return counts;
    }, [cases]);

    const statusFilterOptions = useMemo(
        () => [
            { label: `全部 (${caseTotal})`, value: 'ALL' },
            {
                label: `举证 (${stageCounts[JudgementCaseStatus.Evidence]})`,
                value: JudgementCaseStatus.Evidence,
            },
            {
                label: `辩论 (${stageCounts[JudgementCaseStatus.Debate]})`,
                value: JudgementCaseStatus.Debate,
            },
            {
                label: `终判 (${stageCounts[JudgementCaseStatus.PendingJudgement]})`,
                value: JudgementCaseStatus.PendingJudgement,
            },
            {
                label: `公示 (${stageCounts[JudgementCaseStatus.Published]})`,
                value: JudgementCaseStatus.Published,
            },
        ],
        [caseTotal, stageCounts]
    );

    return (
        <PageShell variant="standard">
            <ResponsiveModal
                size="compact"
                title="公开裁议厅是什么"
                open={processModalOpen}
                onCancel={() => setProcessModalOpen(false)}
                footer={<Button onClick={() => setProcessModalOpen(false)}>知道了</Button>}
                rootClassName="ec-judgement-theme-scope"
            >
                <Space direction="vertical" size={16} style={{ width: '100%' }}>
                    <Paragraph style={{ marginBottom: 0 }}>
                        公开裁议厅用来处理那些靠普通工单很难说清的争议：反复举报、反复申诉、证据片段互相矛盾，或双方对同一段回放有完全不同的理解。
                    </Paragraph>
                    <div className="ec-judgement-process-list">
                        <div className="ec-judgement-process-item">
                            <Text strong>举证</Text>
                            <Text type="secondary">
                                双方提交回放号、时间戳、截图说明、视频链接等事实材料。
                            </Text>
                        </div>
                        <div className="ec-judgement-process-item">
                            <Text strong>辩论</Text>
                            <Text type="secondary">
                                当事人围绕公开材料说明观点，协同见证可以补充对应一方的证据。
                            </Text>
                        </div>
                        <div className="ec-judgement-process-item">
                            <Text strong>陪审</Text>
                            <Text type="secondary">
                                符合资格的玩家可以投票表达倾向，投票会作为管理员判断时的参考。
                            </Text>
                        </div>
                        <div className="ec-judgement-process-item">
                            <Text strong>终判与公示</Text>
                            <Text type="secondary">
                                管理员结合规则、证据链和陪审意见作出处理，结果会保留一段时间供复盘。
                            </Text>
                        </div>
                    </div>
                    <div className="ec-judgement-modal-note">
                        <Text strong>公开，但不公开身份。</Text>
                        <Text type="secondary">
                            页面只展示举报方、被举报方、陪审员、协同见证等角色；不要在发言、附件标题或外链说明中写出玩家
                            ECID、OpenID、昵称、QQ、IP 等身份信息。
                        </Text>
                    </div>
                    <div className="ec-judgement-modal-note">
                        <Text strong>投票不是最终处罚。</Text>
                        <Text type="secondary">
                            陪审票帮助管理员看到玩家如何理解公开材料；最终结论仍由管理员按规则和完整证据链决定。
                        </Text>
                    </div>
                </Space>
            </ResponsiveModal>
            <ResponsiveModal
                size="compact"
                title="陪审团资格"
                open={juryModalOpen}
                onCancel={() => setJuryModalOpen(false)}
                footer={<Button onClick={() => setJuryModalOpen(false)}>知道了</Button>}
                rootClassName="ec-judgement-theme-scope"
            >
                <Space direction="vertical" size={12} style={{ width: '100%' }}>
                    <Paragraph style={{ marginBottom: 0 }}>
                        陪审票表达玩家在公开材料下的判断，供管理员参考；它不是最终处罚本身。
                    </Paragraph>
                    <div>
                        <Text strong>成为陪审员需要同时满足：</Text>
                        <JuryQualificationList
                            eligibility={juryEligibility}
                            loading={juryLoading}
                        />
                    </div>
                    <Text type="secondary">具体案件中，当事人和协同见证不能作为该案陪审员。</Text>
                </Space>
            </ResponsiveModal>
            <ResponsiveModal
                size="standard"
                title="加入协同见证"
                open={witnessModalOpen}
                onCancel={() => setWitnessModalOpen(false)}
                onOk={() => joinForm.submit()}
                okText="加入协同见证"
                cancelText="取消"
                confirmLoading={joining}
                rootClassName="ec-judgement-theme-scope"
            >
                <Space direction="vertical" size={16} style={{ width: '100%' }}>
                    <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                        输入当事人提供的 6 位邀请码。加入后，你将按对应一方身份提交证据和参与辩论。
                    </Paragraph>
                    <Form preserve={false} form={joinForm} layout="vertical" onFinish={joinWitness}>
                        <Form.Item
                            name="ecid"
                            label="以哪个服内账号加入"
                            rules={[{ required: true, message: '请选择服内账号' }]}
                        >
                            <Select
                                loading={ecListLoading}
                                disabled={ecList.length === 0}
                                placeholder={
                                    ecList.length === 0
                                        ? '当前账号暂无已绑定服内账号'
                                        : '选择服内账号'
                                }
                                options={ecList.map(ec => ({
                                    value: ec.ecid,
                                    label: `${ec.name || ec.ecid} (${ec.ecid})`,
                                }))}
                            />
                        </Form.Item>
                        <Form.Item
                            name="inviteCode"
                            label="邀请码"
                            rules={[
                                { required: true, message: '请输入邀请码' },
                                { pattern: /^\d{6}$/, message: '邀请码应为 6 位数字' },
                            ]}
                        >
                            <Input.OTP length={6} />
                        </Form.Item>
                        <div className="ec-judgement-witness-pledge">
                            <Text strong>协同见证声明</Text>
                            <ul>
                                {WITNESS_PLEDGE_ITEMS.map(item => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </div>
                        <Button
                            type="link"
                            style={{ padding: 0, height: 'auto', marginBottom: 8 }}
                            onClick={() => setPublicMaterialNoticeOpen(true)}
                        >
                            {jLang('publicMaterialNoticeLink')}
                        </Button>
                        <Form.Item
                            name="pledgeAccepted"
                            valuePropName="checked"
                            rules={[
                                {
                                    validator: (_, value) =>
                                        value
                                            ? Promise.resolve()
                                            : Promise.reject(new Error('请先确认协同见证声明')),
                                },
                            ]}
                        >
                            <Checkbox>我已阅读并同意以上协同见证声明</Checkbox>
                        </Form.Item>
                    </Form>
                </Space>
            </ResponsiveModal>
            <FeedbackSettingsModal
                open={settingsModalOpen}
                onClose={() => setSettingsModalOpen(false)}
            />
            <PublicMaterialSubmissionNoticeModal
                open={publicMaterialNoticeOpen}
                onClose={() => setPublicMaterialNoticeOpen(false)}
            />

            <PageHeader variant="center" title={JUDGEMENT_PRODUCT_NAME} />
            <Space direction="vertical" style={{ width: '100%' }} size="middle">
                {/* 引导卡 */}
                <PageGuideCard>
                    <Space direction="vertical" style={{ width: '100%' }} size="middle">
                        <Text type="secondary" style={{ display: 'block', lineHeight: 1.7 }}>
                            公开裁议厅用来处理那些靠普通工单很难说清的争议：反复举报、反复申诉、证据片段互相矛盾，或双方对同一段回放有完全不同的理解。
                        </Text>

                        <PageGuideSteps
                            columns={4}
                            items={[
                                { title: '举证', description: '双方提交事实材料' },
                                { title: '辩论', description: '围绕材料说明观点' },
                                { title: '陪审', description: '玩家投票表达倾向' },
                                { title: '终判', description: '管理员作出处理' },
                            ]}
                        />

                        <div className="ec-judgement-action-bar">
                            <Button
                                type="default"
                                icon={<TeamOutlined />}
                                onClick={() => setJuryModalOpen(true)}
                                disabled={juryLoading}
                            >
                                {juryLoading ? '陪审团…' : '陪审团'}
                            </Button>
                            <Button
                                type="default"
                                icon={<UsergroupAddOutlined />}
                                onClick={() => setWitnessModalOpen(true)}
                            >
                                协同见证
                            </Button>
                            <Button
                                type="default"
                                icon={<BellOutlined />}
                                onClick={() => navigate('/judgement/subscriptions')}
                            >
                                我的订阅
                            </Button>
                            <Button
                                type="default"
                                icon={<SettingOutlined />}
                                onClick={() => setSettingsModalOpen(true)}
                            >
                                发言设置
                            </Button>
                        </div>
                    </Space>
                </PageGuideCard>

                {/* 案件列表：不再用大卡片包裹，案件各自成卡，
                    列表区与路径导航共享统一的页面背景 */}
                <div>
                    <div className="ec-judgement-list-toolbar">
                        <div
                            style={{
                                display: 'flex',
                                gap: 12,
                                alignItems: 'center',
                                flexWrap: 'wrap',
                            }}
                        >
                            {isMobile ? (
                                <Select
                                    value={statusFilter}
                                    onChange={value => setStatusFilter(String(value))}
                                    options={statusFilterOptions}
                                    style={{ flex: 1, minWidth: 0 }}
                                />
                            ) : (
                                <Segmented
                                    className="ec-judgement-list-segmented"
                                    value={statusFilter}
                                    onChange={value => setStatusFilter(String(value))}
                                    options={statusFilterOptions}
                                    style={{ flex: 1, minWidth: 0 }}
                                />
                            )}
                            <Select
                                value={sortBy}
                                onChange={value => {
                                    setSortBy(value as 'votes' | 'replies' | 'newest');
                                }}
                                style={{ width: isMobile ? '100%' : 120 }}
                                options={[
                                    { value: 'votes', label: '按投票数' },
                                    { value: 'replies', label: '按回复数' },
                                    { value: 'newest', label: '最新创建' },
                                ]}
                            />
                        </div>
                    </div>
                    {loading ? (
                        // 加载态：渲染贴近案件卡片结构的骨架屏
                        <div className="ec-judgement-case-grid">
                            {[0, 1, 2, 3, 4, 5].map(index => (
                                <Card
                                    key={index}
                                    className="ec-judgement-case-card"
                                    bodyStyle={{ padding: '12px 16px' }}
                                >
                                    <Skeleton
                                        active
                                        title={{ width: '60%' }}
                                        paragraph={{ rows: 2 }}
                                    />
                                </Card>
                            ))}
                        </div>
                    ) : filteredCases.length === 0 ? (
                        <Empty description={gLang('judgement.list.empty')} />
                    ) : (
                        <>
                            <div className="ec-judgement-case-grid">
                                {paginatedCases.map(item => {
                                    const statusColor =
                                        JUDGEMENT_STATUS_TAG_COLOR[item.currentStage];

                                    return (
                                        <Link
                                            key={item.id}
                                            to={`/judgement/${item.id}`}
                                            style={{ textDecoration: 'none', display: 'block' }}
                                        >
                                            <Card
                                                className="ec-judgement-case-card"
                                                style={{
                                                    borderRadius: 8,
                                                    border: `1px solid ${getThemeColor({ light: '#f0f0f0', dark: '#303030' })}`,
                                                    background: getThemeColor({
                                                        light: '#ffffff',
                                                        dark: '#141414',
                                                    }),
                                                }}
                                                bodyStyle={{ padding: '12px 16px' }}
                                                hoverable
                                            >
                                                <div style={{ minWidth: 0 }}>
                                                    {/* 标题行 */}
                                                    <div
                                                        style={{
                                                            marginBottom: 6,
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            gap: 8,
                                                            flexWrap: 'wrap',
                                                        }}
                                                    >
                                                        <Text
                                                            strong
                                                            style={{
                                                                fontSize: 'var(--ec-font-md)',
                                                                lineHeight: 1.4,
                                                            }}
                                                        >
                                                            {item.publicTitle}
                                                        </Text>
                                                        <Tag
                                                            color={statusColor}
                                                            style={{ margin: 0 }}
                                                        >
                                                            {STATUS_TEXT[item.currentStage]}
                                                        </Tag>
                                                        {item.mutualConsentAcceleratedAt && (
                                                            <Tag
                                                                color="processing"
                                                                style={{ margin: 0 }}
                                                            >
                                                                {judgementLang(
                                                                    'schedule.mutualConsentAccelerated'
                                                                )}
                                                            </Tag>
                                                        )}
                                                        <JudgementConsentBadge
                                                            plaintiffConsented={
                                                                item.plaintiffConsented
                                                            }
                                                            defendantConsented={
                                                                item.defendantConsented
                                                            }
                                                            plaintiffConsentDecidedAt={
                                                                item.plaintiffConsentDecidedAt
                                                            }
                                                            defendantConsentDecidedAt={
                                                                item.defendantConsentDecidedAt
                                                            }
                                                        />
                                                    </div>

                                                    {/* 摘要 */}
                                                    <Paragraph
                                                        ellipsis={{ rows: 1 }}
                                                        style={{
                                                            margin: '0 0 6px 0',
                                                            fontSize: 'var(--ec-font-sm)',
                                                            color: 'var(--ant-color-text-secondary)',
                                                            lineHeight: 1.4,
                                                        }}
                                                    >
                                                        {item.adminSummary}
                                                    </Paragraph>

                                                    {/* 元信息 */}
                                                    <Space
                                                        wrap
                                                        size="small"
                                                        style={{ fontSize: 'var(--ec-font-xs)' }}
                                                    >
                                                        <Text type="secondary">
                                                            违规倾向 {votePercent(item)}%
                                                        </Text>
                                                        <Text type="secondary">·</Text>
                                                        <Text type="secondary">
                                                            {item.voteSummary.total} 票
                                                        </Text>
                                                        <Text type="secondary">·</Text>
                                                        <Text type="secondary">
                                                            {item.messageCount} 条回复
                                                        </Text>
                                                        <Text type="secondary">·</Text>
                                                        <Text type="secondary">
                                                            {nextDeadlineText(item)}
                                                        </Text>
                                                    </Space>
                                                </div>
                                            </Card>
                                        </Link>
                                    );
                                })}
                            </div>
                            {filteredCases.length > JUDGEMENT_LIST_PAGE_SIZE && (
                                <div className="ec-judgement-list-pagination">
                                    <Pagination
                                        current={currentPage}
                                        pageSize={JUDGEMENT_LIST_PAGE_SIZE}
                                        total={filteredCases.length}
                                        showSizeChanger={false}
                                        showLessItems
                                        onChange={page => setCurrentPage(page)}
                                    />
                                </div>
                            )}
                        </>
                    )}
                </div>
            </Space>
        </PageShell>
    );
};

export default JudgementList;
