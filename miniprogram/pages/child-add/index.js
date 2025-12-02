import request from '~/api/request'

Page({
  data: {
    name: '',
    birthDate: '',
    gender: 'PREFER_NOT_TO_SAY',
    relationshipType: 'FATHER',
    profile: '',
    isEdit: false,
    childId: '',
    genderOptions: [
      { label: '男孩', value: 'MALE' },
      { label: '女孩', value: 'FEMALE' },
      { label: '保密', value: 'PREFER_NOT_TO_SAY' },
    ],
    relationshipOptions: [
      { label: '爸爸', value: 'FATHER' },
      { label: '妈妈', value: 'MOTHER' },
    ],
    submitting: false,
  },

  onLoad(options) {
    if (options && options.id) {
      const childId = options.id
      this.setData({ isEdit: true, childId })
      wx.setNavigationBarTitle({ title: '编辑孩子' })
      this.loadChild(childId)
    }
  },

  async loadChild(childId) {
    try {
      wx.showLoading({ title: '加载中', mask: true })
      const res = await request(`/child/${childId}`, 'GET')
      const data = res.data.data || {}
      const birthDate = data.birthDate ? this.formatDate(data.birthDate) : ''
      const relationshipType = data.parents && data.parents.length ? (data.parents[0].relationshipType || 'FATHER') : 'FATHER'
      this.setData({
        name: data.name || '',
        gender: data.gender || 'PREFER_NOT_TO_SAY',
        birthDate,
        relationshipType,
        profile: data.profile || '',
      })
    } catch (err) {
      const msg = err?.data?.message || '加载失败'
      wx.showToast({ title: msg, icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  formatDate(value) {
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return ''
    const y = d.getFullYear()
    const m = `${d.getMonth() + 1}`.padStart(2, '0')
    const day = `${d.getDate()}`.padStart(2, '0')
    return `${y}-${m}-${day}`
  },

  onNameInput(e) {
    this.setData({ name: e.detail.value })
  },

  onDateChange(e) {
    this.setData({ birthDate: e.detail.value })
  },

  onGenderTap(e) {
    const value = e.currentTarget.dataset.value
    this.setData({ gender: value })
  },

  onRelationshipTap(e) {
    const value = e.currentTarget.dataset.value
    this.setData({ relationshipType: value })
  },

  onProfileInput(e) {
    this.setData({ profile: e.detail.value })
  },

  async onSubmit() {
    const { name, birthDate, gender, relationshipType, profile, isEdit, childId } = this.data

    if (!name || !name.trim()) {
      wx.showToast({ title: '请填写姓名', icon: 'none' })
      return
    }

    const normalizedProfile = profile && profile.trim() ? profile.trim() : null

    const payload = {
      name: name.trim(),
      gender,
      profile: normalizedProfile,
    }

    if (birthDate) {
      payload.birthDate = birthDate
    }

    try {
      this.setData({ submitting: true })
      wx.showLoading({ title: '提交中', mask: true })
      let res
      if (isEdit) {
        res = await request(`/child/${childId}`, 'PATCH', payload)
      } else {
        payload.relationshipType = relationshipType
        res = await request('/child', 'POST', payload)
      }
      wx.hideLoading()
      wx.showToast({ title: res.data.message || (isEdit ? '更新成功' : '添加成功'), icon: 'success' })
      wx.navigateBack()
    } catch (err) {
      wx.hideLoading()
      const msg = err?.data?.message || (isEdit ? '更新失败' : '添加失败')
      wx.showToast({ title: msg, icon: 'error' })
    } finally {
      this.setData({ submitting: false })
    }
  },
})
