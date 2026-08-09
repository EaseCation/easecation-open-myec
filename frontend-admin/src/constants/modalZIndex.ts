/**
 * 跨弹窗层级常量（仅用于 antd Modal 的 number 类型 zIndex prop）。
 *
 * 设计规范见 DESIGN.md「层级（z-index）」：页面内容与业务浮层一律使用
 * --ec-z-* CSS token；但 Modal 的 zIndex prop 只接受 number，且这里的值用于
 * 多个 Modal 之间的刻意叠放排序（数值必须保持 预览 < 详情 < 置顶详情），
 * 因此集中在该文件定义，业务代码不得再出现其他字面 zIndex。
 */

/** TID 预览弹窗：必须低于工单详情弹窗 */
export const MODAL_Z_INDEX_TID_PREVIEW = 1100;

/** 工单详情弹窗：浮于其他普通弹窗之上 */
export const MODAL_Z_INDEX_TICKET_DETAIL = 1200;

/** 对局记录详情弹窗：必须高于会话详情等所有同级弹窗 */
export const MODAL_Z_INDEX_GAMELOG_DETAIL = 10000;
