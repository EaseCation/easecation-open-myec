// 玩家绑定信息组件

import React, { useEffect, useState } from 'react';
import { App, Table, Spin, Empty, Tag, Button } from 'antd';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import { fetchData, submitData } from '../../../../axiosConfig';
import { gLang } from '@common/language';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';

interface PlayerBindingInfoProps {
    ecid: string;
}

interface BindingInfo {
    totalResults: number;
    inputKind: 'ecid' | 'sourceAccount';
    sourceType: 'netease' | 'java' | null;
    ecidToSourceAccounts: {
        results: Array<{
            displayName: string;
            accountEcid: string;
            originalEcid: string;
            xuid: string;
            sourceType: 'netease' | 'java';
        }>;
    };
    sourceAccountToEcid: {
        results: Array<{
            boundEcid: string;
            accountEcid: string;
            displayName: string;
            xuid: string;
            originalInput: string;
            sourceType: 'netease' | 'java';
        }>;
    };
}

const getSourceTypeLabel = (sourceType: 'netease' | 'java') =>
    sourceType === 'java' ? gLang('ecDetail.sourceTypeJava') : gLang('ecDetail.sourceTypeNetease');

const PlayerBindingInfo: React.FC<PlayerBindingInfoProps> = ({ ecid }) => {
    const { message: messageApi } = App.useApp();
    const { modal } = App.useApp();
    const [loading, setLoading] = useState(false);
    const [bindingInfo, setBindingInfo] = useState<BindingInfo | null>(null);
    const { customTheme, isCustomThemeActive } = useTheme();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBlackOrangeActive = isCustomThemeActive && customTheme === 'blackOrange';

    const loadBindingInfo = async () => {
        if (!ecid) return;

        setLoading(true);
        try {
            await fetchData({
                url: '/ec/binding-info',
                method: 'GET',
                data: { ecid },
                setData: response => setBindingInfo(response.data),
            });
        } catch (error: any) {
            messageApi.error(error.message || gLang('playerBinding.queryBindingFailedShort'));
            setBindingInfo(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadBindingInfo();
    }, [ecid]);

    // 解绑操作
    const handleUnbind = async (record: any) => {
        const xuid = record.xuid || '';

        if (!xuid) {
            messageApi.error(gLang('playerBinding.invalidXuid'));
            return;
        }

        modal.confirm({
            title: gLang('ecDetail.confirmUnbind'),
            icon: <ExclamationCircleOutlined />,
            content: gLang('ecDetail.unbindConfirmDesc'),
            okText: gLang('ecDetail.confirm'),
            cancelText: gLang('cancel'),
            onOk: async () => {
                await submitData({
                    url: '/ec/reset-binding',
                    method: 'POST',
                    data: {
                        ecid: ecid,
                        xuid: xuid,
                    },
                    successMessage: gLang('ecDetail.unbindSuccess'),
                    setIsFormDisabled: () => {},
                    setIsModalOpen: () => {},
                });
                loadBindingInfo();
            },
        });
    };

    // 解绑全部账号
    const handleUnbindAll = async () => {
        modal.confirm({
            title: gLang('ecDetail.confirmUnbindAll'),
            icon: <ExclamationCircleOutlined />,
            content: gLang('ecDetail.unbindAllConfirmDesc'),
            okText: gLang('ecDetail.confirm'),
            cancelText: gLang('cancel'),
            onOk: async () => {
                await submitData({
                    url: '/ec/reset-binding',
                    method: 'POST',
                    data: {
                        ecid: ecid,
                        nick: ecid,
                    },
                    successMessage: gLang('ecDetail.unbindAllSuccess'),
                    setIsFormDisabled: () => {},
                    setIsModalOpen: () => {},
                });
                loadBindingInfo();
            },
        });
    };

    if (loading) {
        return (
            <div style={{ textAlign: 'center', padding: '50px 0' }}>
                <Spin size="large" />
                <div style={{ marginTop: 16 }}>{gLang('ecDetail.loadingBindingInfo')}</div>
            </div>
        );
    }

    if (!bindingInfo) {
        return (
            <Empty
                description={gLang('ecDetail.noBindingInfo')}
                image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
        );
    }

    // 网易账号绑定数据
    const sourceAccountData = bindingInfo.ecidToSourceAccounts.results.map((item, index) => ({
        key: `source-${index}`,
        type: 'sourceAccount',
        displayName: item.displayName,
        accountId: item.accountEcid,
        originalEcid: item.originalEcid,
        xuid: item.xuid,
        sourceType: item.sourceType,
    }));

    // 来源账号反查玩家数据
    const ecidData = bindingInfo.sourceAccountToEcid.results.map((item, index) => ({
        key: `ecid-${index}`,
        type: 'ecid',
        displayName: item.displayName,
        accountId: item.boundEcid,
        sourceAccountEcid: item.accountEcid,
        xuid: item.xuid,
        originalInput: item.originalInput,
        sourceType: item.sourceType,
    }));

    // 合并数据
    const allData = [...sourceAccountData, ...ecidData];

    const columns: any[] = [
        {
            title: gLang('ecDetail.nickname'),
            dataIndex: 'displayName',
            key: 'displayName',
            width: 120,
            ellipsis: true,
            render: (displayName: string) => {
                return displayName ? <span style={{ fontWeight: 600 }}>{displayName}</span> : '-';
            },
        },
        {
            title:
                bindingInfo.inputKind === 'sourceAccount'
                    ? gLang('ecDetail.boundIndependentAccount')
                    : gLang('ecDetail.boundNeteaseAccount'),
            key: 'accountId',
            ellipsis: true,
            render: (_: any, record: any) => {
                return (
                    <span
                        style={{
                            fontFamily: 'monospace',
                            fontSize: 'var(--ec-font-xs)',
                            wordBreak: 'break-all',
                        }}
                    >
                        {record.accountId}
                    </span>
                );
            },
        },
        {
            title: gLang('ecDetail.sourceType'),
            key: 'sourceType',
            width: 80,
            render: (_: any, record: any) => {
                return <Tag>{getSourceTypeLabel(record.sourceType)}</Tag>;
            },
        },
        {
            title: gLang('ecDetail.actions'),
            key: 'action',
            width: 80,
            render: (_: any, record: any) => {
                return (
                    <Button
                        type="link"
                        danger
                        size="small"
                        onClick={() => handleUnbind(record)}
                        title={gLang('ecDetail.unbindAccount')}
                    >
                        {gLang('ecDetail.unbind')}
                    </Button>
                );
            },
        },
    ];

    const tableStyle = isBlackOrangeActive
        ? {
              background: palette.surface,
              color: palette.textPrimary,
          }
        : undefined;

    return (
        <>
            <div>
                <div
                    style={{
                        marginBottom: 16,
                        display: 'flex',
                        alignItems: 'flex-start',
                        flexWrap: 'wrap',
                        gap: 8,
                    }}
                >
                    <h3
                        style={{
                            margin: 0,
                            flex: '1 1 200px',
                            minWidth: 0,
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {gLang('ecDetail.playerBindingInfo')} (
                        {gLang('ecDetail.totalResults', { count: bindingInfo.totalResults })})
                    </h3>
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                            flexShrink: 0,
                        }}
                    >
                        <Tag color={bindingInfo.inputKind === 'sourceAccount' ? 'purple' : 'blue'}>
                            {bindingInfo.inputKind === 'sourceAccount'
                                ? gLang('ecDetail.neteaseIdSearch')
                                : gLang('ecDetail.ecidSearch')}
                        </Tag>
                        {bindingInfo.inputKind !== 'sourceAccount' && (
                            <Button
                                type="primary"
                                danger
                                size="small"
                                onClick={handleUnbindAll}
                                title={gLang('ecDetail.unbindAllAccounts')}
                            >
                                {gLang('ecDetail.unbindAll')}
                            </Button>
                        )}
                    </div>
                </div>

                <Table
                    columns={columns}
                    dataSource={allData}
                    pagination={false}
                    rowKey="key"
                    size="small"
                    style={tableStyle}
                    scroll={{ x: 'max-content' }}
                />
            </div>
        </>
    );
};

export default PlayerBindingInfo;
