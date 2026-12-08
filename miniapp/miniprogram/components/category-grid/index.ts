import {
  chunkCategories,
  pageIndexForCategoryId,
  resolveCategoryIcon
} from '../../utils/category-icon'

const PAGE_SIZE = 12

Component({
  properties: {
    list: { type: Array, value: [] },
    current: { type: String, value: '' }
  },
  data: {
    pages: [] as any[][],
    swiperCurrent: 0,
    showIndicator: false,
    /** 三行完整高度（图标+文案），指示点在 swiper 外，避免挡住第三行 */
    swiperHeight: 520
  },
  observers: {
    'list, current'(list: any[], current: string) {
      const raw = list || []
      const view = raw.map((item) => {
        const icon = resolveCategoryIcon(item.name || '')
        return {
          id: item.id,
          name: item.name,
          short: icon.short,
          iconClass: icon.iconClass,
          iconChar: icon.iconChar
        }
      })
      const pages = chunkCategories(view, PAGE_SIZE)
      const swiperCurrent = pageIndexForCategoryId(raw, current, PAGE_SIZE)
      this.setData({
        pages,
        swiperCurrent,
        showIndicator: pages.length > 1
      })
    }
  },
  methods: {
    onTap(e: WechatMiniprogram.TouchEvent) {
      const id = e.currentTarget.dataset.id
      const name = e.currentTarget.dataset.name
      this.triggerEvent('select', { id, name })
    },
    onSwiperChange(e: WechatMiniprogram.SwiperChange | { detail: { current: number } }) {
      this.setData({ swiperCurrent: e.detail.current })
    }
  }
})
