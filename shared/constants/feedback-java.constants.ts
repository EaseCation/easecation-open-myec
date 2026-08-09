/** Java 版官网 */
export const FEEDBACK_JAVA_OFFICIAL_SITE_URL = 'https://je.easecation.net/';

/** Java 版专区展示的反馈工单 TID 白名单 */
export const FEEDBACK_JAVA_ZONE_TICKET_TIDS = [
    220291, 220292, 220294, 220295, 220297, 220298, 220299, 220300, 220301, 220303, 220305,
    220306, 220309,
] as const;

export type FeedbackJavaZoneTicketTid = (typeof FEEDBACK_JAVA_ZONE_TICKET_TIDS)[number];

const FEEDBACK_JAVA_ZONE_TICKET_TID_SET = new Set<number>(FEEDBACK_JAVA_ZONE_TICKET_TIDS);

/** 判断反馈工单是否属于 Java 版专区 */
export const isFeedbackInJavaZone = (tid: number | null | undefined): boolean => {
    if (tid == null || !Number.isFinite(tid)) {
        return false;
    }
    return FEEDBACK_JAVA_ZONE_TICKET_TID_SET.has(Number(tid));
};
