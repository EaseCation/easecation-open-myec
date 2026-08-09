// E点申请：作品链接（支持 B 站 / 抖音短链与分享文案解析预览）
import { fetchData } from '../../../../axiosConfig';
import React, { useContext } from 'react';
import { Form, Input } from 'antd';
import { gLang } from '@common/language';
import MonthlyLinkVideoModal from './MonthlyLinkVideoModal';
import { FormContext } from 'antd/lib/form/context';
import { Rule } from 'antd/es/form';
import { MediaPlatform } from '@ecuc/shared/types/media.types';
import {
    extractDouyinAwemeId,
    extractDouyinUrlFromText,
    isBilibiliVideoUrl,
    isDouyinVideoUrl,
} from '@common/utils/mediaVideoLink';

interface MonthlyLinkFormItemProps {
    name?: string;
    rules?: Rule[];
    platform?: string; // 平台代码，如 B/D/K/X/W
}

const defaultRules: Rule[] = [
    {
        required: true,
        message: gLang('required'),
    },
    {
        validator: async (_, value) => {
            const text = String(value || '').trim();
            if (!text) return;
            // 允许抖音分享文案（短链夹在乱码中）
            if (extractDouyinUrlFromText(text) || /^(http|https):\/\//.test(text)) {
                return;
            }
            throw new Error(gLang('mediaList.linkReq'));
        },
    },
];

const MonthlyLinkFormItem: React.FC<MonthlyLinkFormItemProps> = ({
    name = 'link',
    rules,
    platform,
}) => {
    const formContext = useContext(FormContext);
    const form = formContext?.form;

    const [bv, setBv] = React.useState<string | null>(null);
    const [awemeId, setAwemeId] = React.useState<string | null>(null);
    const [modalOpen, setModalOpen] = React.useState(false);
    const [inputValue, setInputValue] = React.useState<string>('');

    const handleBlur = async (e: React.FocusEvent<HTMLInputElement>) => {
        const value = e.target.value;
        if (!value?.trim()) {
            return;
        }
        // 自定义校验：允许分享文案
        const hasHttp = /^(http|https):\/\//.test(value.trim());
        const douyinFromText = extractDouyinUrlFromText(value);
        if (!hasHttp && !douyinFromText) {
            return;
        }

        if (isBilibiliVideoUrl(value)) {
            const { longUrl, bv: bvValue } = await convertB23LinkWithBV(value);
            if (longUrl) {
                setInputValue(longUrl);
                form?.setFieldsValue({ [name]: longUrl });
            }
            setBv(bvValue || null);
            setAwemeId(null);
        } else if (isDouyinVideoUrl(value) || douyinFromText) {
            // 支持分享文案：先抽出短链再解析
            const cleaned = douyinFromText || value.trim();
            if (cleaned !== value.trim()) {
                setInputValue(cleaned);
                form?.setFieldsValue({ [name]: cleaned });
            }
            const directId = extractDouyinAwemeId(cleaned);
            if (directId) {
                setAwemeId(directId);
                setBv(null);
                return;
            }
            const { longUrl, awemeId: resolvedId } = await convertDouyinLink(cleaned);
            if (longUrl) {
                setInputValue(longUrl);
                form?.setFieldsValue({ [name]: longUrl });
            }
            setAwemeId(resolvedId || null);
            setBv(null);
        } else {
            setBv(null);
            setAwemeId(null);
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setInputValue(value);
        form?.setFieldsValue({ [name]: value });
    };

    const isWeixinVideo = platform === MediaPlatform.Wechat;

    const computedRules: Rule[] =
        rules || (isWeixinVideo ? [{ required: true, message: gLang('required') }] : defaultRules);

    const canPreview = Boolean(bv || awemeId);

    return (
        <>
            <Form.Item
                label={isWeixinVideo ? gLang('mediaList.workName') : gLang('mediaList.monthlyLink')}
                extra={
                    isWeixinVideo
                        ? gLang('mediaList.workNameIntro')
                        : gLang('mediaList.monthlyLinkIntro')
                }
                name={name}
                rules={computedRules}
            >
                <div style={{ display: 'flex', alignItems: 'center' }}>
                    <Input value={inputValue} onChange={handleChange} onBlur={handleBlur} />
                    {canPreview && (
                        <span
                            style={{ marginLeft: 8, cursor: 'pointer' }}
                            onClick={() => setModalOpen(true)}
                        >
                            <svg width="20" height="20" viewBox="0 0 1024 1024" fill="currentColor">
                                <path d="M512 128C300.3 128 128 300.3 128 512s172.3 384 384 384 384-172.3 384-384S723.7 128 512 128zm0 704c-176.7 0-320-143.3-320-320s143.3-320 320-320 320 143.3 320 320-143.3 320-320 320zm0-480c-88.4 0-160 71.6-160 160s71.6 160 160 160 160-71.6 160-160-71.6-160-160-160zm0 256c-53 0-96-43-96-96s43-96 96-96 96 43 96 96-43 96-96 96z" />
                            </svg>
                        </span>
                    )}
                </div>
            </Form.Item>
            {canPreview && (
                <MonthlyLinkVideoModal
                    bv={bv}
                    awemeId={awemeId}
                    open={modalOpen}
                    onCancel={() => setModalOpen(false)}
                />
            )}
        </>
    );
};

const convertB23LinkWithBV = async (
    shortUrl: string
): Promise<{ longUrl: string; bv: string | null }> => {
    try {
        let resultUrl = shortUrl;
        let bv: string | null = null;
        await fetchData({
            url: '/proxy/bilibili/convert-b23-link',
            method: 'GET',
            data: { url: shortUrl },
            setData: (data: any) => {
                if (data && data.url) {
                    resultUrl = data.url;
                }
                if (data && data.bv) {
                    bv = data.bv;
                }
            },
        });
        return { longUrl: resultUrl, bv: bv };
    } catch {
        return { longUrl: shortUrl, bv: null };
    }
};

const convertDouyinLink = async (
    rawUrl: string
): Promise<{ longUrl: string; awemeId: string | null }> => {
    try {
        let resultUrl = rawUrl;
        let awemeId: string | null = null;
        await fetchData({
            url: '/proxy/douyin/convert-link',
            method: 'GET',
            data: {
                url: rawUrl,
                ua: navigator.userAgent,
            },
            setData: (data: any) => {
                if (data && data.url) {
                    resultUrl = data.url;
                }
                if (data && data.awemeId) {
                    awemeId = data.awemeId;
                }
            },
        });
        return { longUrl: resultUrl, awemeId };
    } catch {
        return { longUrl: rawUrl, awemeId: extractDouyinAwemeId(rawUrl) };
    }
};

export default MonthlyLinkFormItem;
