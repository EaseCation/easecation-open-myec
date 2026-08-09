// 工单操作中的开发者模式

import React, { useState } from 'react';
import { Button, Card, Input, Space, Typography } from 'antd';
import {
    DownOutlined,
    ExclamationCircleOutlined,
    ToolOutlined,
    UpOutlined,
} from '@ant-design/icons';
import { submitData } from '@common/axiosConfig';
import { Ticket } from '@ecuc/shared/types/ticket.types';
import { ResponsiveModal } from '@common/components/Overlay';
import { gLang } from '@common/language';

const { TextArea } = Input;
const { Text } = Typography;

interface OperationResult {
    index: number;
    payload: any;
    success: boolean;
    message: string;
    result?: any;
}

interface QuickOpsComponentProps {
    ticket: Ticket;
    setIsFormDisabled: (disabled: boolean) => void;
    messageApi: any;
    modal: any;
}

/**
 * 获取对象中嵌套属性的值，支持数组下标，如 "details[0].displayTitle"
 */
function getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((acc, key) => {
        if (!acc) return undefined;
        const arrayMatch = key.match(/^(\w+)\[(\d+)\]$/);
        if (arrayMatch) {
            const prop = arrayMatch[1];
            const index = parseInt(arrayMatch[2], 10);
            return acc[prop] ? acc[prop][index] : undefined;
        }
        return acc[key];
    }, obj);
}

/**
 * 使用 ES6 模板字符串语法，即 ${变量名}，替换成 ticket 中对应的值
 */
function replaceTemplateString(str: string, ticket: Ticket): string {
    return str.replace(/\$\{([^}]+)\}/g, (match, variableName) => {
        const key = variableName.trim();
        const value = getNestedValue(ticket, key);
        return value !== undefined ? String(value) : '';
    });
}

/**
 * 递归遍历对象或数组，将其中字符串中的模板表达式进行替换
 */
function transformPayloadWithTicket(obj: any, ticket: Ticket): any {
    if (typeof obj === 'string') {
        return replaceTemplateString(obj, ticket);
    } else if (Array.isArray(obj)) {
        return obj.map(item => transformPayloadWithTicket(item, ticket));
    } else if (obj && typeof obj === 'object') {
        const newObj: any = {};
        for (const key in obj) {
            newObj[key] = transformPayloadWithTicket(obj[key], ticket);
        }
        return newObj;
    }
    return obj;
}

const QuickOpsComponent: React.FC<QuickOpsComponentProps> = ({
    ticket,
    setIsFormDisabled,
    messageApi,
    modal,
}) => {
    // 保存 JSON 输入框的内容
    const [quickOpJson, setQuickOpJson] = useState<string>('');
    // 存储每个操作的结果
    const [operationResults, setOperationResults] = useState<OperationResult[]>([]);
    // 控制进度弹窗显示
    const [progressModalVisible, setProgressModalVisible] = useState(false);

    // 批量提交快捷操作，并展示进度
    const handleMultipleQuickOps = async (jsonOverride?: string) => {
        const jsonData = jsonOverride ?? quickOpJson;
        if (!jsonData.trim()) {
            messageApi.warning(gLang('QuickOps.enterValidJson'));
            return;
        }
        try {
            await new Promise<void>((resolve, reject) => {
                modal.confirm({
                    icon: <ExclamationCircleOutlined />,
                    title: gLang('QuickOps.confirmSubmitTitle'),
                    content: (
                        <div>
                            <p>{gLang('QuickOps.confirmSubmitContent')}</p>
                            <p>{gLang('QuickOps.quickActionContentLabel')}</p>
                            <pre
                                style={{
                                    maxHeight: 200,
                                    overflow: 'auto',
                                    whiteSpace: 'pre-wrap',
                                    wordBreak: 'break-all',
                                }}
                            >
                                {jsonData}
                            </pre>
                        </div>
                    ),
                    okText: gLang('admin.quickOpsConfirm'),
                    cancelText: gLang('QuickOps.cancelText'),
                    onOk: () => resolve(),
                    onCancel: () => reject(gLang('QuickOps.cancelText')),
                });
            });

            const parsed = JSON.parse(jsonData);
            const items = Array.isArray(parsed) ? parsed : [parsed];
            setOperationResults([]);
            setProgressModalVisible(true);

            const results: OperationResult[] = [];
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                const finalUrl = item.url || '/ticket/admin';
                const finalData = transformPayloadWithTicket(item.data || {}, ticket);

                try {
                    const response = await submitData({
                        data: finalData,
                        url: finalUrl,
                        redirectTo: '',
                        successMessage: gLang('QuickOps.submitSuccess'),
                        method: 'POST',
                        setIsFormDisabled,
                        setIsModalOpen: () => {},
                    });
                    results.push({
                        index: i + 1,
                        payload: { url: finalUrl, data: finalData },
                        success: true,
                        message: gLang('QuickOps.submitSuccess'),
                        result: response,
                    });
                } catch (error: any) {
                    results.push({
                        index: i + 1,
                        payload: { url: finalUrl, data: finalData },
                        success: false,
                        message: error?.message || gLang('QuickOps.submitFail'),
                    });
                }
                setOperationResults([...results]);
            }

            messageApi.success(gLang('QuickOps.allOpsCompleted'));
            setQuickOpJson('');
        } catch (error) {
            messageApi.error(gLang('QuickOps.cancelOrError') + error);
        }
    };

    const [collapsed, setCollapsed] = useState(true);

    return (
        <>
            <Card
                size="small"
                styles={{
                    header: {
                        padding: '8px 12px',
                        color: collapsed ? 'var(--ant-color-text-tertiary)' : undefined,
                    },
                    body: collapsed ? { padding: 0, display: 'none' } : { padding: 12 },
                }}
                title={
                    <Space
                        size={8}
                        align="center"
                        onClick={() => setCollapsed(prev => !prev)}
                        style={{ cursor: 'pointer' }}
                    >
                        <ToolOutlined
                            style={{
                                color: collapsed ? 'var(--ant-color-text-tertiary)' : undefined,
                            }}
                        />
                        <Text
                            strong
                            type={collapsed ? 'secondary' : undefined}
                            style={{ fontSize: 'var(--ec-font-md)' }}
                        >
                            {gLang('QuickOps.title')}
                        </Text>
                    </Space>
                }
                extra={
                    <Button
                        type="text"
                        size="small"
                        icon={collapsed ? <DownOutlined /> : <UpOutlined />}
                        onClick={() => setCollapsed(prev => !prev)}
                        title={
                            collapsed ? gLang('common.switch.open') : gLang('common.switch.close')
                        }
                        style={{ color: collapsed ? 'var(--ant-color-text-tertiary)' : undefined }}
                    />
                }
                style={{ marginBottom: 16 }}
            >
                <Space direction="vertical" style={{ width: '100%' }} size={12}>
                    {/* JSON 输入框 */}
                    <TextArea
                        value={quickOpJson}
                        onChange={e => setQuickOpJson(e.target.value)}
                        rows={3}
                        placeholder={gLang('QuickOps.jsonPlaceholder')}
                    />

                    {/* 主操作按钮 */}
                    <Space wrap>
                        <Button
                            type="primary"
                            onClick={() => handleMultipleQuickOps()}
                            disabled={!quickOpJson.trim()}
                        >
                            {gLang('QuickOps.executeButton')}
                        </Button>
                    </Space>
                </Space>
            </Card>

            <ResponsiveModal
                size="standard"
                title={gLang('QuickOps.progressModalTitle')}
                open={progressModalVisible}
                onCancel={() => setProgressModalVisible(false)}
                footer={[
                    <Button key="close" onClick={() => setProgressModalVisible(false)}>
                        {gLang('QuickOps.closeButton')}
                    </Button>,
                ]}
            >
                {operationResults.length === 0 && <p>{gLang('QuickOps.processingMessage')}</p>}
                {operationResults.map(result => (
                    <Card key={result.index} style={{ marginBottom: 8 }}>
                        <p>
                            <strong>
                                {gLang('QuickOps.opNumber')}
                                {result.index}
                            </strong>
                        </p>
                        <p>
                            {gLang('QuickOps.requestUrl')}
                            {result.payload.url}
                        </p>
                        <p>
                            {gLang('QuickOps.requestData')}
                            {JSON.stringify(result.payload.data)}
                        </p>
                        <p>
                            {gLang('QuickOps.statusLabel')}
                            {result.success ? (
                                <span style={{ color: 'green' }}>
                                    {gLang('QuickOps.successStatus')}
                                </span>
                            ) : (
                                <span style={{ color: 'red' }}>{gLang('QuickOps.failStatus')}</span>
                            )}
                        </p>
                        <p>
                            {gLang('QuickOps.messageLabel')}
                            {result.message}
                        </p>
                        {result.result && (
                            <p>
                                {gLang('QuickOps.resultLabel')}
                                {JSON.stringify(result.result)}
                            </p>
                        )}
                    </Card>
                ))}
            </ResponsiveModal>
        </>
    );
};

export default QuickOpsComponent;
