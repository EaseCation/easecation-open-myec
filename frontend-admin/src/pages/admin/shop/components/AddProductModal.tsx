import type { AddFormValues } from '../ShopAdmin';
import ProductFormModal, { type SpinRewardProductOption } from './ProductFormModal';

interface AddProductModalProps {
    readonly open: boolean;
    readonly onCancel: () => void;
    readonly onOk: (values: AddFormValues) => void;
    readonly confirmLoading: boolean;
    readonly spinRewardProductOptions?: SpinRewardProductOption[];
    readonly priceLabelKey?: string;
    readonly spinLotteryHintKey?: string;
    readonly initialValues?: Partial<AddFormValues>;
    readonly feedbackSeedMode?: boolean;
}

export default function AddProductModal({
    open,
    onCancel,
    onOk,
    confirmLoading,
    spinRewardProductOptions = [],
    priceLabelKey,
    spinLotteryHintKey,
    initialValues = {},
    feedbackSeedMode = false,
}: AddProductModalProps) {
    return (
        <ProductFormModal
            open={open}
            onCancel={onCancel}
            onSubmit={onOk as any}
            confirmLoading={confirmLoading}
            mode={'add'}
            initialValues={initialValues}
            spinRewardProductOptions={spinRewardProductOptions}
            priceLabelKey={priceLabelKey}
            spinLotteryHintKey={spinLotteryHintKey}
            feedbackSeedMode={feedbackSeedMode}
        />
    );
}
