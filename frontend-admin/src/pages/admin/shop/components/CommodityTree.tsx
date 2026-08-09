import { useEffect, useMemo, useState, type Key } from 'react';
import { Avatar, Empty, Input, Space, Spin, Tree, Typography } from 'antd';
import type { DataNode } from 'antd/es/tree';
import { gLang } from '@common/language';

/** 与后端 ItemInfo 对齐的商品库条目 */
export type CommodityItem = {
    category: string;
    processedId: string;
    originalId: string;
    name: string;
    image: string;
};

export type CommodityData = Record<string, CommodityItem[]>;

type CommodityTreeProps = {
    readonly data: CommodityData | null;
    readonly loading?: boolean;
    readonly onItemClick?: (item: CommodityItem) => void;
};

const cleanDisplayName = (name: string, fallback: string): string => {
    const cleaned = String(name || '')
        .replace(/\{[^}]*\}/g, '')
        .trim();
    if (!cleaned || cleaned.startsWith('shop.')) {
        return fallback;
    }
    return cleaned;
};

/** 将商品库条目映射为商城 json 所需的 category / idItem */
export const resolveShopItemIds = (
    item: CommodityItem
): { category: string; idItem: string } => {
    const category = item.category;
    const prefix = `${category}.`;
    const idItem = item.originalId.startsWith(prefix)
        ? item.originalId.slice(prefix.length)
        : item.processedId;
    return { category, idItem };
};

const generateTreeData = (data: CommodityData, keyword: string): DataNode[] => {
    const normalized = keyword.trim().toLowerCase();
    return Object.entries(data)
        .map(([typeId, items]) => {
            const children = items
                .filter(item => {
                    if (!normalized) return true;
                    return (
                        typeId.toLowerCase().includes(normalized) ||
                        item.originalId.toLowerCase().includes(normalized) ||
                        item.processedId.toLowerCase().includes(normalized) ||
                        item.name.toLowerCase().includes(normalized)
                    );
                })
                .map(item => {
                    const titleText = cleanDisplayName(item.name, item.originalId);
                    const showAvatar = Boolean(item.image?.startsWith('http'));
                    return {
                        key: `${typeId}/${item.originalId}`,
                        isLeaf: true,
                        title: (
                            <Space size={8} align="start">
                                {showAvatar ? (
                                    <Avatar src={item.image} size={28} shape="square" />
                                ) : (
                                    <Avatar size={28} shape="square">
                                        {titleText.slice(0, 1)}
                                    </Avatar>
                                )}
                                <div style={{ minWidth: 0 }}>
                                    <Typography.Text
                                        style={{
                                            display: 'block',
                                            lineHeight: 1.3,
                                            wordBreak: 'break-all',
                                        }}
                                    >
                                        {titleText}
                                    </Typography.Text>
                                    <Typography.Text
                                        type="secondary"
                                        style={{
                                            fontSize: 'var(--ec-font-xs)',
                                            wordBreak: 'break-all',
                                        }}
                                    >
                                        {item.originalId}
                                    </Typography.Text>
                                </div>
                            </Space>
                        ),
                    } satisfies DataNode;
                });

            if (children.length === 0) {
                return null;
            }

            return {
                key: typeId,
                title: typeId,
                children,
            } satisfies DataNode;
        })
        .filter(Boolean) as DataNode[];
};

/**
 * 创作者商城可视化选品树：一级 typeId，二级物品（图标 + 名称 + id）。
 * 组件只负责展示与回调，不直接写表单。
 */
export default function CommodityTree({ data, loading, onItemClick }: CommodityTreeProps) {
    const [keyword, setKeyword] = useState('');
    const [expandedKeys, setExpandedKeys] = useState<Key[]>([]);
    const treeData = useMemo(() => (data ? generateTreeData(data, keyword) : []), [data, keyword]);
    const hasFilter = keyword.trim().length > 0;

    useEffect(() => {
        if (hasFilter) {
            setExpandedKeys(treeData.map(node => String(node.key)));
        }
    }, [hasFilter, treeData]);

    if (loading) {
        return (
            <div style={{ padding: 24, textAlign: 'center' }}>
                <Spin />
            </div>
        );
    }

    if (!data || Object.keys(data).length === 0) {
        return <Empty description={gLang('shopAdmin.commodity.empty')} />;
    }

    return (
        <Space direction="vertical" style={{ width: '100%' }} size={12}>
            <Input.Search
                allowClear
                placeholder={gLang('shopAdmin.commodity.searchPlaceholder')}
                value={keyword}
                onChange={e => setKeyword(e.target.value)}
            />
            {treeData.length === 0 ? (
                <Empty description={gLang('shopAdmin.commodity.noMatch')} />
            ) : (
                <Tree
                    treeData={treeData}
                    height={360}
                    virtual
                    selectable
                    expandedKeys={expandedKeys}
                    onExpand={keys => setExpandedKeys(keys)}
                    onSelect={selectedKeys => {
                        if (selectedKeys.length === 0 || !onItemClick || !data) {
                            return;
                        }
                        const key = String(selectedKeys[0]);
                        const slashIndex = key.indexOf('/');
                        if (slashIndex <= 0) {
                            return;
                        }
                        const typeId = key.slice(0, slashIndex);
                        const originalId = key.slice(slashIndex + 1);
                        const selectedItem = data[typeId]?.find(
                            item => item.originalId === originalId
                        );
                        if (selectedItem) {
                            onItemClick(selectedItem);
                        }
                    }}
                />
            )}
        </Space>
    );
}
