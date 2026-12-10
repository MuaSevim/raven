import { Modal, View, Text, StyleSheet, Pressable } from 'react-native';
import { create } from 'zustand';
import { colors, typography, spacing, borderRadius } from '../../theme';
import Button from './Button';

/**
 * App-wide dialog. `Alert.alert(title, message, buttons)` has the same signature as
 * React Native's Alert so call sites stay familiar, but every popup looks the same:
 * centered card, stacked pill buttons, destructive actions in red.
 */
export interface DialogButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

interface DialogState {
  title: string;
  message?: string;
  buttons: DialogButton[];
}

const useDialogStore = create<{ queue: DialogState[]; push: (d: DialogState) => void; shift: () => void }>((set) => ({
  queue: [],
  push: (d) => set((s) => ({ queue: [...s.queue, d] })),
  shift: () => set((s) => ({ queue: s.queue.slice(1) })),
}));

export const Alert = {
  alert(title: string, message?: string, buttons?: DialogButton[]) {
    useDialogStore.getState().push({
      title,
      message,
      buttons: buttons && buttons.length ? buttons : [{ text: 'OK' }],
    });
  },
};

export function DialogHost() {
  const current = useDialogStore((s) => s.queue[0]);
  const shift = useDialogStore((s) => s.shift);

  if (!current) return null;

  const close = (button?: DialogButton) => {
    shift();
    // Let the modal unmount before running the action (it may navigate or open another dialog)
    setTimeout(() => button?.onPress?.(), 0);
  };

  const cancel = current.buttons.find((b) => b.style === 'cancel');
  const actions = current.buttons.filter((b) => b.style !== 'cancel');

  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => close(cancel)} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={() => close(cancel)}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={styles.title}>{current.title}</Text>
          {current.message ? <Text style={styles.message}>{current.message}</Text> : null}
          <View style={styles.buttons}>
            {actions.map((b, i) => (
              <Button
                key={`${b.text}-${i}`}
                title={b.text}
                size="md"
                variant={b.style === 'destructive' ? 'danger' : i === 0 ? 'primary' : 'secondary'}
                onPress={() => close(b)}
              />
            ))}
            {cancel ? <Button title={cancel.text} size="md" variant="ghost" onPress={() => close(cancel)} /> : null}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  card: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.xl, color: colors.textPrimary },
  message: {
    fontFamily: typography.fontFamily.regular,
    fontSize: typography.fontSize.base,
    color: colors.textSecondary,
    lineHeight: typography.fontSize.base * 1.4,
  },
  buttons: { gap: spacing.sm, marginTop: spacing.md },
});
