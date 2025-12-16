import dayjs from 'dayjs';

const PROJECT_CATEGORY_MAP = {
  OTHER: '其他',
  EDUCATION: '教育',
  HEALTH: '健康',
  ENTERTAINMENT: '娱乐',
};

const TASK_REPEAT_RULE_MAP = {
  NONE: '不重复',
  DAILY: '每天',
  MON: '周一',
  TUE: '周二',
  WED: '周三',
  THU: '周四',
  FRI: '周五',
  SAT: '周六',
  SUN: '周日',
};

Component({
  properties: {
    initialData: {
      type: Object,
      value: null,
      observer(newVal) {
        if (newVal) {
          this.initForm(newVal);
        }
      },
    },
  },

  data: {
    project: {
      title: '',
      description: '',
      category: 'OTHER',
      startDate: '',
      endDate: '',
    },
    tasks: [],
    
    // UI State
    categoryOptions: Object.keys(PROJECT_CATEGORY_MAP).map(key => ({ label: PROJECT_CATEGORY_MAP[key], value: key })),
    repeatRuleOptions: Object.keys(TASK_REPEAT_RULE_MAP).map(key => ({ label: TASK_REPEAT_RULE_MAP[key], value: key })),
    
    categoryLabel: '',
    
    categoryPickerVisible: false,
    startDatePickerVisible: false,
    endDatePickerVisible: false,
    
    taskScheduledDatePickerVisible: false,
    taskRepeatPickerVisible: false,
    currentTaskIndex: -1,
    
    minDate: new Date('2020-01-01').getTime(),
    maxDate: new Date('2030-12-31').getTime(),
  },

  methods: {
    initForm(data) {
      if (!data) return;

      const project = {
        title: data.title || '',
        description: data.description || '',
        category: data.category || 'OTHER',
        startDate: data.startDate ? dayjs(data.startDate).valueOf() : Date.now(),
        endDate: data.endDate ? dayjs(data.endDate).valueOf() : null,
      };

      const tasks = (data.tasks || []).map(task => ({
        ...task,
        title: task.title || '',
        description: task.description || '',
        points: task.points || 0,
        scheduledDate: task.scheduledDate ? dayjs(task.scheduledDate).valueOf() : null,
        repeatRule: task.repeatRule || 'NONE',
        repeatRuleLabel: TASK_REPEAT_RULE_MAP[task.repeatRule || 'NONE']
      }));

      this.setData({
        project,
        tasks,
        categoryLabel: PROJECT_CATEGORY_MAP[project.category],
      });
    },

    // Project Handlers
    onProjectInput(e) {
      const { field } = e.currentTarget.dataset;
      const { value } = e.detail;
      this.setData({
        [`project.${field}`]: value
      });
    },

    onCategoryPicker() {
      this.setData({ categoryPickerVisible: true });
    },

    onCategoryChange(e) {
      const { value, label } = e.detail;
      const val = value[0];
      const lab = label[0];
      this.setData({
        'project.category': val,
        categoryLabel: lab,
        categoryPickerVisible: false
      });
    },

    onDatePicker(e) {
      const { type } = e.currentTarget.dataset;
      this.setData({
        [`${type}DatePickerVisible`]: true
      });
    },

    onDateChange(e) {
      const { type } = e.currentTarget.dataset;
      const { value } = e.detail;
      this.setData({
        [`project.${type}Date`]: value,
        [`${type}DatePickerVisible`]: false
      });
    },
    
    hidePicker() {
        this.setData({
            categoryPickerVisible: false,
            startDatePickerVisible: false,
            endDatePickerVisible: false,
            taskScheduledDatePickerVisible: false,
            taskRepeatPickerVisible: false
        })
    },

    // Task Handlers
    onTaskInput(e) {
      const { index, field } = e.currentTarget.dataset;
      const { value } = e.detail;
      this.setData({
        [`tasks[${index}].${field}`]: value
      });
    },
    
    onTaskPointsChange(e) {
        const { index } = e.currentTarget.dataset;
        const { value } = e.detail;
        this.setData({
            [`tasks[${index}].points`]: Number(value)
        });
    },

    onTaskDatePicker(e) {
      const { index } = e.currentTarget.dataset;
      this.setData({
        taskScheduledDatePickerVisible: true,
        currentTaskIndex: index
      });
    },

    onTaskDateChange(e) {
      const { value } = e.detail;
      const { currentTaskIndex } = this.data;
      if (currentTaskIndex > -1) {
        this.setData({
          [`tasks[${currentTaskIndex}].scheduledDate`]: value,
          taskScheduledDatePickerVisible: false,
          currentTaskIndex: -1
        });
      }
    },

    onTaskRepeatPicker(e) {
        const { index } = e.currentTarget.dataset;
        this.setData({
            taskRepeatPickerVisible: true,
            currentTaskIndex: index
        })
    },

    onTaskRepeatChange(e) {
        const { value, label } = e.detail;
        const { currentTaskIndex } = this.data;
        if (currentTaskIndex > -1) {
            this.setData({
                [`tasks[${currentTaskIndex}].repeatRule`]: value[0],
                [`tasks[${currentTaskIndex}].repeatRuleLabel`]: label[0],
                taskRepeatPickerVisible: false,
                currentTaskIndex: -1
            });
        }
    },

    onAddTask() {
      const newTask = {
        title: '',
        description: '',
        points: 0,
        scheduledDate: null,
        repeatRule: 'NONE',
        repeatRuleLabel: TASK_REPEAT_RULE_MAP['NONE']
      };
      this.setData({
        tasks: [...this.data.tasks, newTask]
      });
    },

    onDeleteTask(e) {
      const { index } = e.currentTarget.dataset;
      const tasks = [...this.data.tasks];
      tasks.splice(index, 1);
      this.setData({ tasks });
    },

    formatDate(timestamp) {
      if (!timestamp) return '';
      return dayjs(timestamp).format('YYYY-MM-DD HH:mm');
    },

    onSubmit() {
        // TODO: Validate logic can be added here
        const { project, tasks } = this.data;
        
        // Convert dates back to ISO string or Date object as required by schema?
        // Schema expects Date object or ISO string. JSON serialization uses ISO string.
        
        const output = {
            ...project,
            startDate: new Date(project.startDate).toISOString(),
            endDate: project.endDate ? new Date(project.endDate).toISOString() : null,
            tasks: tasks.map(t => ({
                ...t,
                scheduledDate: t.scheduledDate ? new Date(t.scheduledDate).toISOString() : null
            }))
        }

        this.triggerEvent('submit', output);
    }
  }
});