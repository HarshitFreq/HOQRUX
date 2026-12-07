import { Alert, Platform } from 'react-native';

export interface ConfirmActionOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
}

export interface AlertRequest {
  mode: 'confirm' | 'alert';
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm?: () => void | Promise<void>;
  onCancel?: () => void;
}

type AlertHandler = (req: AlertRequest) => void;
let registeredHandler: AlertHandler | null = null;

export function registerAlertHandler(handler: AlertHandler | null): void {
  registeredHandler = handler;
}

export function confirmAction(options: ConfirmActionOptions): void {
  if (registeredHandler) {
    registeredHandler({
      mode: 'confirm',
      title: options.title,
      message: options.message,
      confirmText: options.confirmText,
      cancelText: options.cancelText,
      destructive: options.destructive,
      onConfirm: options.onConfirm,
      onCancel: options.onCancel,
    });
    return;
  }

  if (Platform.OS === 'web') {
    const text = options.title ? `${options.title}\n\n${options.message}` : options.message;
    const ok = typeof window !== 'undefined' ? window.confirm(text) : true;
    if (ok) {
      void options.onConfirm();
    } else {
      options.onCancel?.();
    }
    return;
  }

  Alert.alert(
    options.title,
    options.message,
    [
      { text: options.cancelText || 'Cancel', style: 'cancel', onPress: options.onCancel },
      {
        text: options.confirmText || 'Confirm',
        style: options.destructive ? 'destructive' : 'default',
        onPress: options.onConfirm,
      },
    ]
  );
}

export function showAlert(title: string, message?: string, onOk?: () => void): void {
  if (registeredHandler) {
    registeredHandler({
      mode: 'alert',
      title,
      message,
      confirmText: 'OK',
      onConfirm: onOk,
    });
    return;
  }

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      const text = [title, message].filter(Boolean).join('\n\n');
      window.alert(text);
      onOk?.();
    }
    return;
  }

  Alert.alert(title, message, onOk ? [{ text: 'OK', onPress: onOk }] : undefined);
}
