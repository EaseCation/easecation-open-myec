import React from 'react';
import { ConfigProvider, Drawer, Grid, Modal } from 'antd';
import type { DrawerProps, ModalProps } from 'antd';

export type ResponsiveModalSize = 'compact' | 'standard';
export type ResponsiveDrawerSize = 'small' | 'standard' | 'large';

const modalWidths: Record<ResponsiveModalSize, number> = {
    compact: 480,
    standard: 640,
};

const drawerWidths: Record<ResponsiveDrawerSize, number | string> = {
    small: 400,
    standard: 520,
    large: 'min(960px, calc(100vw - 64px))',
};

type ManagedModalProps = Omit<
    ModalProps,
    | 'centered'
    | 'destroyOnClose'
    | 'destroyOnHidden'
    | 'getContainer'
    | 'style'
    | 'styles'
    | 'width'
    | 'zIndex'
>;

export interface ResponsiveModalProps extends ManagedModalProps {
    size?: ResponsiveModalSize;
}

export const ResponsiveModal: React.FC<ResponsiveModalProps> = ({
    size = 'standard',
    className,
    confirmLoading,
    cancelButtonProps,
    okButtonProps,
    closable,
    keyboard,
    mask,
    maskClosable,
    footer,
    focusable,
    ...props
}) => {
    const screens = Grid.useBreakpoint();
    const isDesktop = Boolean(screens.md);
    const submitting = Boolean(confirmLoading);
    const resolvedMask =
        mask === false
            ? false
            : {
                  ...(typeof mask === 'object' ? mask : {}),
                  closable:
                      submitting
                          ? false
                          : (typeof mask === 'object' ? mask.closable : undefined) ?? maskClosable,
              };

    return (
        <Modal
            {...props}
            className={['ec-responsive-modal', className].filter(Boolean).join(' ')}
            width={isDesktop ? modalWidths[size] : 'calc(100vw - 32px)'}
            centered={size === 'compact'}
            destroyOnHidden
            confirmLoading={confirmLoading}
            closable={submitting ? false : closable}
            keyboard={submitting ? false : keyboard}
            mask={resolvedMask}
            // Ant Design 6 默认 focus trap 会把焦点从 Portal 下拉层抢回 Modal，导致 Select 等立刻关闭
            focusable={{
                ...focusable,
                trap: false,
            }}
            footer={
                typeof footer === 'function' ? (
                    (originNode, extra) => (
                        <ConfigProvider componentSize={isDesktop ? 'middle' : 'large'}>
                            {footer(originNode, extra)}
                        </ConfigProvider>
                    )
                ) : footer == null ? (
                    footer
                ) : (
                    <ConfigProvider componentSize={isDesktop ? 'middle' : 'large'}>
                        {footer}
                    </ConfigProvider>
                )
            }
            cancelButtonProps={{
                ...cancelButtonProps,
                size: isDesktop ? 'middle' : 'large',
                disabled: submitting || cancelButtonProps?.disabled,
            }}
            okButtonProps={{
                ...okButtonProps,
                size: isDesktop ? 'middle' : 'large',
            }}
            styles={{
                body: {
                    maxHeight: isDesktop ? 'calc(100dvh - 200px)' : 'calc(100dvh - 160px)',
                    overflowX: 'hidden',
                    overflowY: 'auto',
                },
            }}
        />
    );
};

type ManagedDrawerProps = Omit<
    DrawerProps,
    | 'destroyOnClose'
    | 'destroyOnHidden'
    | 'getContainer'
    | 'height'
    | 'placement'
    | 'size'
    | 'style'
    | 'styles'
    | 'width'
    | 'zIndex'
>;

export interface ResponsiveDrawerProps extends ManagedDrawerProps {
    size?: ResponsiveDrawerSize;
}

export const ResponsiveDrawer: React.FC<ResponsiveDrawerProps> = ({
    size = 'standard',
    className,
    footer,
    focusable,
    ...props
}) => {
    const screens = Grid.useBreakpoint();
    const isDesktop = Boolean(screens.md);

    return (
        <Drawer
            {...props}
            className={['ec-responsive-drawer', className].filter(Boolean).join(' ')}
            placement={isDesktop ? 'right' : 'bottom'}
            width={isDesktop ? drawerWidths[size] : undefined}
            height={isDesktop ? undefined : 'calc(100dvh - 56px)'}
            destroyOnHidden
            // 与 ResponsiveModal 相同：关闭 focus trap，避免 Portal 下拉在抽屉内无法聚焦/立刻关闭
            focusable={{
                ...focusable,
                trap: false,
            }}
            styles={{ body: { overflowY: 'auto' } }}
            footer={
                footer == null ? (
                    footer
                ) : (
                    <ConfigProvider componentSize={isDesktop ? 'middle' : 'large'}>
                        {footer}
                    </ConfigProvider>
                )
            }
        />
    );
};
