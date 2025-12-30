const app = getApp()

Component({
  options: {
    styleIsolation: 'shared',
    multipleSlots: true,
  },
  properties: {
    navType: {
      type: String,
      value: 'title',
    },
    leftType: {
      type: String,
      value: 'none',
      observer: 'handleLeftTypeChange',
    },
    titleText: String,
  },
  data: {
    statusHeight: 0,
    showChildSelector: true,
    showBack: false,
    dropdownVisible: false,
    children: [],
    currentChild: null,
    currentChildName: '选择孩子',
    currentChildAvatar: '',
    currentChildInitial: '孩',
  },
  lifetimes: {
    attached() {
      const statusHeight = wx.getWindowInfo().statusBarHeight
      this.setData({ statusHeight })
      this.handleLeftTypeChange(this.data.leftType)
      this.syncFromGlobal()

      this.childrenListener = (children = []) => {
        this.setChildren(children)
      }
      this.currentChildListener = (child) => {
        this.updateCurrentChild(child || null, false)
      }
      if (app?.eventBus) {
        app.eventBus.on('children-updated', this.childrenListener)
        app.eventBus.on('current-child-updated', this.currentChildListener)
      }
    },
    detached() {
      if (app?.eventBus) {
        if (this.childrenListener) app.eventBus.off('children-updated', this.childrenListener)
        if (this.currentChildListener) app.eventBus.off('current-child-updated', this.currentChildListener)
      }
    },
  },
  methods: {
    formatChild(child = {}) {
      const displayName = child.name || child.nickName || child.childName || '未命名'
      const avatar = child.avatar || child.avatarUrl || child.photo || child.cover || ''
      const initial = displayName ? displayName.slice(-1) : '孩'
      return {
        ...child,
        _displayName: displayName,
        _avatar: avatar,
        _initial: initial,
      }
    },
    prepareChildren(children = []) {
      return (children || []).map((item) => this.formatChild(item))
    },
    handleLeftTypeChange(value) {
      const showChildSelector = value === 'selector'
      const showBack = value === 'back'
      this.setData({
        showChildSelector,
        showBack,
        dropdownVisible: showChildSelector ? this.data.dropdownVisible : false,
      })
    },
    syncFromGlobal() {
      const children = this.prepareChildren(app?.globalData?.children || [])
      const currentChildRaw = app?.globalData?.currentChild || null
      const currentChild = currentChildRaw ? this.formatChild(currentChildRaw) : null
      this.setData({ children })
      if (currentChild) {
        this.updateCurrentChild(currentChild, false)
      } else if (children.length) {
        this.updateCurrentChild(children[0], true)
      } else {
        this.updateCurrentChild(null, false)
      }
    },
    setChildren(children = []) {
      const formatted = this.prepareChildren(children)
      this.setData({ children: formatted })
      const current = this.data.currentChild
      if (current) {
        const stillExists = formatted.find((item) => String(item.id) === String(current.id))
        if (!stillExists) {
          this.updateCurrentChild(formatted[0] || null, true)
        }
      } else if (formatted.length) {
        this.updateCurrentChild(formatted[0], true)
      }
    },
    updateCurrentChild(child, propagate = false) {
      const currentChild = child ? this.formatChild(child) : null
      const currentChildName = currentChild?._displayName || '选择孩子'
      const currentChildAvatar = currentChild?._avatar || ''
      const currentChildInitial = currentChild?._initial || '孩'
      this.setData({ currentChild, currentChildName, currentChildAvatar, currentChildInitial })
      if (propagate) {
        if (app?.globalData) {
          app.globalData.currentChild = currentChild
        }
        if (app?.eventBus) {
          app.eventBus.emit('current-child-updated', currentChild)
        }
      }
    },
    toggleDropdown() {
      if (!this.data.showChildSelector) return
      this.setData({ dropdownVisible: !this.data.dropdownVisible })
    },
    closeDropdown() {
      this.setData({ dropdownVisible: false })
    },
    handleSelect(e) {
      const { id } = e.currentTarget.dataset
      const selected = this.data.children.find((item) => String(item.id) === String(id))
      if (!selected) return
      this.updateCurrentChild(selected, true)
      this.setData({ dropdownVisible: false })
    },
    handleBack() {
      const pages = getCurrentPages()
      if (pages.length > 1) {
        wx.navigateBack({ delta: 1 })
      } else {
        wx.switchTab({ url: '/pages/home/index' })
      }
    },
  },
});
