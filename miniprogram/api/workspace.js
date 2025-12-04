import request from './request';

export const getWorkspaceByChildId = (childId) => {
  return request(`/workspace/child/${childId}`, 'GET');
};

export const createWorkspace = (data) => {
  return request('/workspace', 'POST', data);
};