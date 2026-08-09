import React from 'react';
import { Alert, Button } from 'antd';
import { gLang } from '@common/language';
import { ResponsiveDrawer } from '@common/components/Overlay';
import styles from './RecruitmentDrawer.module.css';

type RecruitmentDrawerProps = {
    open: boolean;
    onApply: () => void;
    onClose: () => void;
};

const recruitmentRoles = ['projectManagement', 'qualityAssurance', 'serverModeration'] as const;

const RecruitmentDrawer: React.FC<RecruitmentDrawerProps> = ({ open, onApply, onClose }) => (
    <ResponsiveDrawer
        footer={
            <div className={styles.footer}>
                <Button onClick={onClose}>{gLang('dashboard.recruitment.close')}</Button>
                <Button onClick={onApply} type="primary">
                    {gLang('dashboard.recruitment.apply')}
                </Button>
            </div>
        }
        onClose={onClose}
        open={open}
        size="standard"
        title={gLang('dashboard.recruitment.title')}
    >
        <div className={styles.content}>
            <p className={styles.intro}>
                {gLang('dashboard.recruitment.introPrefix')}
                <strong>{gLang('dashboard.recruitment.roleSummary')}</strong>
                {gLang('dashboard.recruitment.introSuffix')}
            </p>

            <Alert
                description={gLang('dashboard.recruitment.eligibilityDescription')}
                message={gLang('dashboard.recruitment.eligibilityTitle')}
                showIcon
                type="info"
            />

            <div className={styles.roles}>
                {recruitmentRoles.map(role => (
                    <section className={styles.role} key={role}>
                        <h3 className={styles.roleTitle}>
                            {gLang(`dashboard.recruitment.roles.${role}.title`)}
                        </h3>
                        <p className={styles.roleDescription}>
                            {gLang(`dashboard.recruitment.roles.${role}.description`)}
                        </p>
                    </section>
                ))}
            </div>

            <p className={styles.closing}>{gLang('dashboard.recruitment.closing')}</p>
        </div>
    </ResponsiveDrawer>
);

export default RecruitmentDrawer;
