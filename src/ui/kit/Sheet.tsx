import { View, Text, Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ReactNode } from 'react';
import { X } from 'lucide-react-native';
import { Modal } from '@/src/ui/Modal';
import { Button } from './Button';
import { kitColors } from './colors';
import { GlassPane, frame, glass, liquidGlass } from '@/src/ui/glass';
import Animated, { FadeInUp, ReduceMotion } from 'react-native-reanimated';
import { motion } from '@/src/ui/glass';
import { useLayout, useKeyboard } from '../layout';

/** Forms stay readable on a 13-inch screen: the card is full width, its content is not. */
const COLUMN = 960;

interface SheetAction {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}

/**
 * Sheet — the one dialog of the app (owner, Dec 5): a glass card that comes down from the
 * top of the screen, full width, over a dim veil. Title + quiet subtitle + close, scrolling
 * body, footer with actions on the right (Cancel, then the one primary). Pass `primary`
 * for the standard footer, or `footer` for anything custom.
 *
 * Every sheet has the same place and width; only the height follows the content. It hangs
 * from the top so the keyboard never covers it: the height is the room above the keys, and
 * the header compacts while typing. Search sheets pass `fill` (take all the room) and
 * `scroll={false}` (they host their own FlatList). `wide` is kept for callers and ignored.
 */
export function Sheet({
  visible, onClose, title, subtitle, wide, children, primary, secondary, danger, footer, footerNote, fill, scroll = true,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  wide?: boolean;
  children: ReactNode;
  /** The sheet's main action (near-black). Adds a Cancel button automatically. */
  primary?: SheetAction;
  /** Replaces the default Cancel. */
  secondary?: SheetAction;
  /** Destructive action, shown on the left. */
  danger?: SheetAction;
  /** Custom footer (replaces the standard actions). */
  footer?: ReactNode;
  /** Quiet text on the left of the footer (e.g. "Saved to Foundry"). */
  footerNote?: string;
  /** Take all the available height (search/picker sheets). */
  fill?: boolean;
  /** Wrap children in a ScrollView (default). Pass false when the body manages its own list. */
  scroll?: boolean;
}) {
  const showFooter = !!(footer || primary || danger);
  const cancel = secondary ?? { label: 'Cancel', onPress: onClose };
  const layout = useLayout();
  const keyboard = useKeyboard();
  const insets = useSafeAreaInsets();

  const typing = keyboard.visible;
  void wide;
  const top = Math.max(insets.top, 8) + 8;
  const bottom = (typing ? keyboard.height : insets.bottom) + 16;
  const width = layout.width - frame.gap * 2;
  const maxHeight = Math.max(240, layout.height - top - bottom);
  // Content sits in a centred column on wide screens; the card itself spans the screen.
  const side = Math.max(28, Math.round((width - COLUMN) / 2));
  // On iOS 26 nothing above the pane may fade: the system's glass does not draw inside a view
  // whose opacity is animating. The card drops in instead.
  return (
    <Modal visible={visible} transparent animationType={liquidGlass ? 'none' : 'fade'} onRequestClose={onClose}>
      {/* A dark veil and a nearly solid panel: the form is the only thing to read. */}
      <View className="flex-1 items-center" style={{ paddingTop: top, paddingBottom: bottom, backgroundColor: glass.veil }}>
        <Animated.View
          className="flex-shrink"
          entering={FadeInUp.withInitialValues(liquidGlass ? { opacity: 1, transform: [{ translateY: -25 }] } : { transform: [{ translateY: -25 }] }).duration(motion.riseMs).reduceMotion(ReduceMotion.System)}
          style={[{ width, maxHeight }, fill ? { height: maxHeight } : null]}
        >
        <GlassPane
          strong
          radius={frame.radius}
          className="flex-shrink"
          style={[{ width, maxHeight }, fill ? { height: maxHeight } : null]}
        >
        <View className="flex-shrink" style={[{ borderRadius: frame.radius, overflow: 'hidden' }, fill ? { flex: 1 } : null]}>
          <View className={`flex-row items-start justify-between gap-[16px] ${typing ? 'pt-[8px] pb-[4px]' : 'pt-[22px] pb-[4px]'}`} style={{ paddingLeft: side, paddingRight: side - 14 }}>
            <View className="flex-1 pt-[2px]">
              <Text className="text-heading-lg text-text-primary" style={{ fontWeight: '500', letterSpacing: -0.2 }}>{title}</Text>
              {subtitle && !typing ? <Text className="text-body-sm text-text-tertiary mt-[4px]">{subtitle}</Text> : null}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={8}
              className="w-[44px] h-[44px] rounded-full items-center justify-center"
            >
              {({ pressed }) => (
                <View className={`w-[40px] h-[40px] rounded-full items-center justify-center ${pressed ? 'bg-bg-subtle' : 'bg-bg-elevated'}`}>
                  <X size={20} color={kitColors.icon} />
                </View>
              )}
            </Pressable>
          </View>

          {scroll ? (
            <ScrollView
              className={fill ? 'flex-1' : 'flex-shrink'}
              contentContainerStyle={{ paddingHorizontal: side, paddingTop: 16, paddingBottom: 20 }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          ) : (
            <View className={fill ? 'flex-1' : 'flex-shrink'} style={{ paddingHorizontal: side - 28 }}>{children}</View>
          )}

          {showFooter ? (
            <View className={`flex-row items-center gap-[8px] ${typing ? 'py-[8px]' : 'pt-[8px] pb-[20px]'}`} style={{ paddingHorizontal: side - 4 }}>
              {footer ?? (
                <>
                  {danger ? <Button variant="danger" {...danger} /> : null}
                  <View className="flex-1">
                    {footerNote ? <Text className="text-body-sm text-text-tertiary" numberOfLines={1}>{footerNote}</Text> : null}
                  </View>
                  <Button variant="ghost" {...cancel} />
                  {primary ? <Button variant="primary" {...primary} /> : null}
                </>
              )}
            </View>
          ) : null}
        </View>
        </GlassPane>
        </Animated.View>
      </View>
    </Modal>
  );
}
