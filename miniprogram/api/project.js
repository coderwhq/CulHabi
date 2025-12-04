import request from './request';

export const getProjectById = (id) => {
  return request(`/project/${id}`, 'GET');
};

export const createProject = (data) => {
  return request('/project', 'POST', data);
};

export const createTask = (projectId, data) => {
  return request(`/project/${projectId}/tasks`, 'POST', data);
};

export const updateTaskStatus = (taskId, status) => {
  return request(`/project/tasks/${taskId}/status`, 'PATCH', { status });
};

export const updateTask = (taskId, data) => {
  return request(`/project/tasks/${taskId}`, 'PATCH', data);
};

export const deleteTask = (taskId, deleteMode = 'SKIP') => {
  return request(`/project/tasks/${taskId}?deleteMode=${deleteMode}`, 'DELETE');
};