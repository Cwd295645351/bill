const COLORS = ['#1f6f5b', '#c4893a', '#c2413a', '#3d8b74', '#6b7280', '#8a6a3b', '#4d6b62', '#1f7a4d']

Component({
  properties: {
    list: { type: Array, value: [] },
    current: { type: String, value: '' }
  },
  data: {
    view: [] as any[],
    colors: COLORS
  },
  observers: {
    list(list: any[]) {
      const view = (list || []).map((item) => ({
        id: item.id,
        name: item.name,
        short: (item.name || '?').slice(0, 1)
      }))
      this.setData({ view })
    }
  },
  methods: {
    onTap(e: WechatMiniprogram.TouchEvent) {
      const id = e.currentTarget.dataset.id
      const name = e.currentTarget.dataset.name
      this.triggerEvent('select', { id, name })
    }
  }
})
