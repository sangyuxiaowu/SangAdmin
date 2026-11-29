export const getPasskeyErrorMessage = (error: unknown): string => {
  if (!(error instanceof Error)) return 'Passkey 操作失败，请重试';
  switch (error.name) {
    case 'NotAllowedError':
      return '操作已取消或超时，请重试并在浏览器提示中完成验证';
    case 'InvalidStateError':
      return '该认证器已绑定当前账号，请使用其他认证器';
    case 'SecurityError':
      return '当前来源不受信任，请使用 HTTPS 或 localhost 并检查服务器 Origin 配置';
    case 'NotSupportedError':
      return '当前浏览器或认证器不支持所请求的 Passkey 功能';
    case 'AbortError':
      return 'Passkey 操作已取消';
    default:
      return error.message || 'Passkey 操作失败，请重试';
  }
};

export const formatPasskeyDate = (value: string | null): string =>
  value ? new Date(value).toLocaleString() : '尚未使用';
