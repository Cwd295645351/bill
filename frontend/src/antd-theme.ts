import type { ThemeConfig } from 'antd'

const ACCENT = '#1f6f5b'
const ACCENT_DARK = '#195949'

/** 与现网 Element Plus 主色一致：松绿，而不是 antd 默认蓝 */
export const antdTheme: ThemeConfig = {
  cssVar: { key: 'ledger' },
  token: {
    colorPrimary: ACCENT,
    colorInfo: ACCENT,
    colorLink: ACCENT,
    colorLinkHover: ACCENT_DARK,
    colorLinkActive: ACCENT_DARK,
    colorSuccess: '#1f7a4d',
    colorError: '#c2413a',
    colorWarning: '#c4893a',
    colorText: '#606266',
    colorTextSecondary: '#909399',
    colorBorder: '#eceae4',
    colorBgContainer: '#fffcf8',
    colorBgElevated: '#fffcf8',
    colorBgLayout: '#f6f5f2',
    borderRadius: 8,
    fontFamily: '"Microsoft YaHei", "微软雅黑", "PingFang SC", sans-serif',
  },
  components: {
    Button: {
      primaryShadow: 'none',
      defaultShadow: 'none',
      dangerShadow: 'none',
      defaultColor: '#606266',
      defaultHoverColor: ACCENT,
      defaultActiveColor: ACCENT_DARK,
      defaultBorderColor: '#dcdfe6',
      defaultHoverBorderColor: ACCENT,
      defaultActiveBorderColor: ACCENT_DARK,
    },
    Form: {
      itemMarginBottom: 18,
      verticalLabelPadding: '0 0 2px',
      labelColor: '#606266',
    },
    Input: {
      colorText: '#606266',
    },
    InputNumber: {
      colorText: '#606266',
    },
    Select: {
      colorText: '#606266',
    },
    DatePicker: {
      colorText: '#606266',
    },
    Radio: {
      colorPrimary: ACCENT,
      wrapperMarginInlineEnd: 6,
    },
    Modal: {
      titleFontSize: 18,
      contentBg: '#fffcf8',
      headerBg: '#fffcf8',
      footerBg: '#fffcf8',
    },
    Pagination: {
      colorPrimary: ACCENT,
    },
    Tabs: {
      itemSelectedColor: ACCENT,
      inkBarColor: ACCENT,
    },
  },
}
