const unavailable = () => Promise.reject(new Error('The showcase requires an injected API fixture.'));

export const insightsApi = {
  getIssueAnalytics: unavailable,
  getImprovementRecommendations: unavailable,
  createChecklistTemplate: unavailable,
  assignChecklist: unavailable,
  completeChecklistTask: unavailable,
  downloadImprovementCsv: unavailable,
} as const;
