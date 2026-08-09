// axiosConfig.ts
import axios, { AxiosRequestConfig } from 'axios';
import { getGlobalMessageApi } from './utils/messageApiHolder';
import { gLang } from './language';
import { BACKEND_DOMAIN } from './global';
import { safeStorageGet, safeStorageRemove, safeStorageSet } from './utils/safeStorage';
import { isSessionAuthFailure } from './utils/authFailure';

type RequestConfig = AxiosRequestConfig & {
    skipAuthRedirect?: boolean;
    _retried?: boolean;
};

interface FetchDataParams<T = any> {
    url: string;
    method: 'GET' | 'POST' | 'PUT' | 'DELETE';
    data?: any;
    setData?: (data: T) => void;
    setSpin?: ((data: any) => void) | (() => void);
    callback?: () => void;
    config?: RequestConfig;
    silentError?: boolean;
}

export const fetchData = async <T = any>({
    url,
    method,
    data,
    setData,
    setSpin = () => {},
    callback,
    config,
    silentError = false,
}: FetchDataParams<T>): Promise<T> => {
    try {
        let response;
        if (method === 'GET') {
            response = await axiosInstance.get(url, { ...config, params: data });
        } else if (method === 'POST') {
            response = await axiosInstance.post(url, data, config);
        } else if (method === 'PUT') {
            response = await axiosInstance.put(url, data, config);
        } else if (method === 'DELETE') {
            response = await axiosInstance.delete(url, { ...config, data });
        } else {
            throw new Error(`Unsupported method: ${method}`);
        }

        if (response.data.EPF_code && response.data.EPF_code !== 200) {
            const api = getGlobalMessageApi();
            if (api && !silentError) {
                api.error(
                    response.data.message ? response.data.message : response.data.EPF_description
                );
            }
        } else {
            setData?.(response.data as T);
        }
        return response.data as T;
    } catch (error: any) {
        const epfData = error.response?.data;
        const epfCode = epfData?.EPF_code;
        const errorMsg = epfData?.message || epfData?.EPF_description;
        // HTTP 非 2xx 时 axios 会进 catch；此前这里只处理了登录过期，其它业务错误没有 toast
        if (errorMsg) {
            if (!silentError) {
                const api = getGlobalMessageApi();
                if (api) {
                    api.error(errorMsg);
                }
            }
            if (epfCode === 8003 && !config?.skipAuthRedirect) {
                const currentUrl = window.location.href;
                window.location.href = '/login?return_to=' + encodeURIComponent(currentUrl);
            }
        }
        throw error;
    } finally {
        setSpin(false);
        // 执行回调函数
        if (callback) {
            callback();
        }
    }
};

interface SubmitDataParams {
    data: any;
    url: string;
    successMessage: string;
    method: 'GET' | 'POST' | 'PUT' | 'DELETE';
    redirectTo?: string;
    setIsFormDisabled: (isDisabled: boolean) => void;
    setIsModalOpen: (isOpen: boolean) => void;
}

export const submitData = async ({
    data,
    url,
    successMessage,
    method,
    redirectTo,
    setIsFormDisabled,
    setIsModalOpen,
    messageApi,
}: SubmitDataParams & { messageApi?: any }) => {
    if (messageApi) {
        messageApi.loading(gLang('inProgress'), 0.5);
    } else {
        const api = getGlobalMessageApi();
        if (api) {
            api.loading(gLang('inProgress'), 0.5);
        }
    }
    setIsFormDisabled(true); // 禁用表单

    // 转换data中的每一项为中文UTF8编码，注意不是URI编码
    // for (let key in data) {
    //   if (data[key] !== null && data[key] !== undefined && typeof data[key] === 'string') {
    //     data[key] = encodeURIComponent(data[key]);
    //   }
    // }

    try {
        let response;

        if (method === 'GET') {
            response = await axiosInstance.get(url, { params: data });
        } else if (method === 'PUT') {
            response = await axiosInstance.put(url, data);
        } else if (method === 'DELETE') {
            response = await axiosInstance.delete(url, { data });
        } else {
            // 默认为POST
            response = await axiosInstance.post(url, data);
        }

        if (response.data.EPF_code && response.data.EPF_code !== 200) {
            const api = messageApi || getGlobalMessageApi();
            if (api) {
                api.error(
                    response.data.message ? response.data.message : response.data.EPF_description
                );
            }
        } else {
            const api = messageApi || getGlobalMessageApi();
            if (api) {
                api.success(gLang(successMessage));
            }
            // wait for 1 second
            await new Promise(resolve => setTimeout(resolve, 1000));
            setIsModalOpen(false); // 关闭模态窗口
            if (redirectTo) {
                window.location.href = redirectTo; // 重定向到指定页面
            }
        }
        // 返回响应数据
        return response.data;
    } catch (error: any) {
        if (error.response?.data?.EPF_code && error.response?.data?.EPF_code !== 200) {
            const api = messageApi || getGlobalMessageApi();
            if (api) {
                api.error(
                    error.response.data.message
                        ? error.response.data.message
                        : error.response.data.EPF_description
                );
            }
        }
        throw error;
    } finally {
        setIsFormDisabled(false); // 重新启用表单
    }
};

const axiosInstance = axios.create({
    baseURL: BACKEND_DOMAIN,
});

axiosInstance.interceptors.request.use(
    config => {
        const token = safeStorageGet('jwt');
        if (token) {
            config.headers['Authorization'] = `Bearer ${token}`;
        }
        return config;
    },
    error => {
        return Promise.reject(error);
    }
);

let isRefreshing = false;
let refreshSubscribers: Array<{ resolve: (token: string) => void; reject: (error: any) => void }> =
    [];

const onTokenRefreshed = (newToken: string) => {
    refreshSubscribers.forEach(({ resolve }) => resolve(newToken));
    refreshSubscribers = [];
};

const onRefreshFailed = (error: any) => {
    refreshSubscribers.forEach(({ reject }) => reject(error));
    refreshSubscribers = [];
};

const addRefreshSubscriber = (resolve: (token: string) => void, reject: (error: any) => void) => {
    refreshSubscribers.push({ resolve, reject });
};

const clearAuthAndRedirect = (skipRedirect = false) => {
    safeStorageRemove('jwt');
    safeStorageRemove('jwt_refresh');
    if (skipRedirect) return;
    const currentUrl = window.location.href;
    window.location.href = '/login?return_to=' + encodeURIComponent(currentUrl);
};

// 只有用户中心明确返回的会话错误才刷新 token，避免下游 401 触发整站退出。
axiosInstance.interceptors.response.use(
    response => response,
    async error => {
        const status = error.response?.status;
        const epfCode = error.response?.data?.EPF_code;
        const originalRequest = (error.config || {}) as RequestConfig;
        const skipAuthRedirect = Boolean(originalRequest.skipAuthRedirect);
        const shouldTryRefresh = isSessionAuthFailure(status, epfCode);

        if (shouldTryRefresh) {
            const requestUrl = originalRequest?.url || '';
            if (
                requestUrl.includes('/user/refresh') ||
                requestUrl.includes('/user/logout') ||
                originalRequest._retried
            ) {
                clearAuthAndRedirect(skipAuthRedirect);
                return Promise.reject(error);
            }

            const refreshToken = safeStorageGet('jwt_refresh');
            if (!refreshToken) {
                clearAuthAndRedirect(skipAuthRedirect);
                return Promise.reject(error);
            }

            if (isRefreshing) {
                return new Promise((resolve, reject) => {
                    addRefreshSubscriber((newToken: string) => {
                        originalRequest.headers = originalRequest.headers || {};
                        originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
                        resolve(axiosInstance(originalRequest));
                    }, reject);
                });
            }

            isRefreshing = true;
            originalRequest._retried = true;

            try {
                const refreshResp = await axiosInstance.post(
                    '/user/refresh',
                    {
                        refresh_token: refreshToken,
                    },
                    { skipAuthRedirect, timeout: 15_000 } as RequestConfig
                );
                const newToken = refreshResp.data?.token || refreshResp.data?.data?.token;
                const newRefreshToken =
                    refreshResp.data?.refresh_token || refreshResp.data?.data?.refresh_token;

                if (!newToken || typeof newToken !== 'string') {
                    throw new Error('No token in refresh response');
                }

                safeStorageSet('jwt', newToken);
                if (typeof newRefreshToken === 'string' && newRefreshToken) {
                    safeStorageSet('jwt_refresh', newRefreshToken);
                }
                axiosInstance.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
                onTokenRefreshed(newToken);

                originalRequest.headers = originalRequest.headers || {};
                originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
                return axiosInstance(originalRequest);
            } catch (_refreshError) {
                onRefreshFailed(_refreshError);
                clearAuthAndRedirect(skipAuthRedirect);
                return Promise.reject(error);
            } finally {
                isRefreshing = false;
            }
        }

        // 保留原有 /admin/ticket/assign* 的 403 特殊提示
        if (status === 403) {
            const currentPath = window.location.pathname;
            const requestUrl = originalRequest?.url || '';
            const errorMessage = error.response?.data?.message;

            // 检查是否是冻结错误消息
            if (errorMessage === gLang('axios.accountFrozen')) {
                const messageApi = getGlobalMessageApi();
                if (messageApi) {
                    messageApi.error(errorMessage);
                }
                return Promise.reject(error);
            }

            // Check if current page is /admin/ticket/assign* or request URL is /ticket/assign
            if (
                currentPath.startsWith('/admin/ticket/assign') ||
                requestUrl.includes('/ticket/assign')
            ) {
                const messageApi = getGlobalMessageApi();
                if (messageApi) {
                    messageApi.warning(gLang('adminPermission.insufficient'));
                }
                // Navigate back to previous page after a short delay
                setTimeout(() => {
                    window.history.back();
                }, 500);
                return Promise.reject(error);
            }
        }
        return Promise.reject(error);
    }
);

export default axiosInstance;
