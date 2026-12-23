import { message } from 'antd'

/** 对齐现网 ElMessage：成功 / 失败 / 提示 */
export const toast = {
  success: (content: string) => {
    void message.success(content)
  },
  error: (content: string) => {
    void message.error(content)
  },
  warning: (content: string) => {
    void message.warning(content)
  },
  info: (content: string) => {
    void message.info(content)
  },
}
