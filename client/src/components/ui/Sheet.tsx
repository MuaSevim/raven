import { ReactNode } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { colors, typography, spacing } from '../../theme';
import BottomModal from './BottomModal';

interface SheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** The one bottom sheet: grabber, title, close, content. Used for every input popup. */
export default function Sheet({ visible, title, onClose, children }: SheetProps) {
  return (
    <BottomModal visible={visible} onClose={onClose}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <TouchableOpacity onPress={onClose} hitSlop={10}>
          <X size={22} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>
      <View style={styles.body}>{children}</View>
    </BottomModal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md },
  title: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.xl, color: colors.textPrimary },
  body: { gap: spacing.md },
});
