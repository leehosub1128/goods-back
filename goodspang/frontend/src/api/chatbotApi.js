import apiClient from './client';

export const askChatbot = async (message) => {
    const response = await apiClient.post('/chatbot/ask', { message });
    return response.data;
};
