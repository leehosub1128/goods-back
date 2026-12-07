import axios from 'axios';
import { clearAuthSession } from '../utils/auth';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const apiClient = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
    timeout: 30_000,
    headers: {
        'Content-Type': 'application/json',
    },
});

apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        const responseData = error?.response?.data;
        const status = error?.response?.status;

        let customMessage = '\uc694\uccad \ucc98\ub9ac \uc911 \uc624\ub958\uac00 \ubc1c\uc0dd\ud588\uc2b5\ub2c8\ub2e4.';

        if (responseData?.message) {
            customMessage = responseData.message;
        } else if (Array.isArray(responseData?.data) && responseData.data.length > 0) {
            customMessage = responseData.data.join('\n');
        } else if (error?.message === 'Network Error') {
            customMessage = '\uc11c\ubc84\uc5d0 \uc5f0\uacb0\ud560 \uc218 \uc5c6\uc2b5\ub2c8\ub2e4. \ubc31\uc5d4\ub4dc \uc2e4\ud589 \uc0c1\ud0dc\uc640 CORS \uc124\uc815\uc744 \ud655\uc778\ud574\uc8fc\uc138\uc694.';
        }

        if (status === 401) {
            clearAuthSession({ onlyIfSignedIn: true });
        }

        if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
            customMessage = '서버 응답 시간이 초과되었습니다. 저장·주문 내역을 먼저 확인한 후 다시 시도해주세요.';
        } else if (!responseData?.message && status === 413) {
            customMessage = '업로드 용량을 초과했습니다. 이미지 파일을 5MB 이하로 줄여주세요.';
        } else if (!responseData?.message && status === 429) {
            customMessage = '요청이 많아 잠시 제한되었습니다. 잠시 기다린 뒤 다시 시도해주세요.';
        }

        // Keep AxiosError identity so cancellation and network error checks still work.
        error.customMessage = customMessage;
        return Promise.reject(error);
    }
);

export default apiClient;
