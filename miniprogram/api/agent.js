import request from './request';

export const createAgentProject = (data) => {
  return request('/agent/project', 'POST', data);
};