import React from 'react';
import { Progress, Skeleton } from 'antd';
import { CheckCircleFilled } from '@ant-design/icons';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import DataCard from './DataCard';
import EmptyDataState from './EmptyDataState';
import { formatNumber } from '../../../../utils/formatNumber';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import type { PlayerTasks, TaskProgress } from '../../../../types/gameData';

interface TaskProgressPanelProps {
    tasks: PlayerTasks | null;
    loading?: boolean;
}

const TaskProgressPanel: React.FC<TaskProgressPanelProps> = ({ tasks, loading }) => {
    const { isDark, customTheme, isCustomThemeActive } = useTheme();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBO = isCustomThemeActive && customTheme === 'blackOrange';

    const textPrimary = isBO ? palette.textPrimary : isDark ? '#f5f5f5' : '#1f1f1f';
    const textSecondary = isBO ? palette.textSecondary : isDark ? 'rgba(255,255,255,0.65)' : '#595959';
    const accent = isBO ? palette.accent : '#1890ff';

    if (loading) {
        return <DataCard title={playerRecordLang('task.title')}><Skeleton active paragraph={{ rows: 3 }} /></DataCard>;
    }

    if (!tasks) return <DataCard title={playerRecordLang('task.title')}><EmptyDataState message={playerRecordLang('task.noData')} height={60} /></DataCard>;

    const allTasks: { label: string; task: TaskProgress }[] = [];
    if (tasks.skywars) {
        allTasks.push({ label: playerRecordLang('task.skywarsKill'), task: tasks.skywars.kill });
        allTasks.push({ label: playerRecordLang('task.skywarsWin'), task: tasks.skywars.win });
    }
    if (tasks.murdermystery) {
        allTasks.push({ label: playerRecordLang('task.murderHero'), task: tasks.murdermystery.hero });
        allTasks.push({ label: playerRecordLang('task.murderKillerWin'), task: tasks.murdermystery.killerWin });
    }

    if (allTasks.length === 0) return <DataCard title={playerRecordLang('task.title')}><EmptyDataState message={playerRecordLang('task.noData')} height={60} /></DataCard>;

    const completedCount = allTasks.filter(t => t.task.completed).length;

    return (
        <DataCard
            title={playerRecordLang('task.title')}
            extra={playerRecordLang('task.completedSummary', { completed: completedCount, total: allTasks.length })}
        >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {allTasks.map(({ label, task }, i) => {
                    const pct = task.target > 0 ? Math.min(100, Math.round((task.progress / task.target) * 100)) : 0;
                    return (
                        <div key={i}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                                <span style={{ fontSize: 'var(--ec-font-sm)', color: textSecondary }}>{label}</span>
                                {task.completed ? (
                                    <span style={{ fontSize: 'var(--ec-font-xs)', color: '#52c41a' }}>
                                        <CheckCircleFilled style={{ marginRight: 4 }} />
                                        {task.completedAt ? new Date(task.completedAt).toLocaleDateString('zh-CN') : playerRecordLang('common.completed')}
                                    </span>
                                ) : (
                                    <span style={{ fontSize: 'var(--ec-font-xs)', color: textPrimary, fontVariantNumeric: 'tabular-nums' }}>
                                        {formatNumber(task.progress)} / {formatNumber(task.target)}
                                    </span>
                                )}
                            </div>
                            <Progress
                                percent={task.completed ? 100 : pct}
                                showInfo={false}
                                strokeColor={task.completed ? '#52c41a' : accent}
                                trailColor={isDark ? 'rgba(255,255,255,0.06)' : '#f0f0f0'}
                                size="small"
                            />
                        </div>
                    );
                })}
            </div>
        </DataCard>
    );
};

export default TaskProgressPanel;
