import apiClient from './client';

export const getMyNotifications = async (page = 0) => (await apiClient.get('/notifications/my', { params: { page } })).data;
export const getUnreadNotificationCount = async () => (await apiClient.get('/notifications/unread-count')).data;
export const markNotificationRead = async (notificationId) => (await apiClient.patch(`/notifications/${notificationId}/read`)).data;
export const markAllNotificationsRead = async () => (await apiClient.patch('/notifications/read-all')).data;
export const getFollowFeed = async () => (await apiClient.get('/notifications/follow')).data;
export const markFollowFeedRead = async (checkedAt) => (await apiClient.patch('/notifications/follow/read', { checkedAt })).data;
