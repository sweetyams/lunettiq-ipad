import { useEffect, useRef } from 'react';
import { View, Text, Pressable, Animated } from 'react-native';
import { X, AlertCircle, CheckCircle, AlertTriangle, Info } from 'lucide-react-native';
import { useToastStore, type ToastMessage, type ToastType } from './useToastStore';
import { kitColors } from './kit/colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { glass } from './glass/tokens';
import { useKeyboard } from './layout';

/** Room the floating tab bar takes at the foot of the screen. */
const TAB_BAR_HEIGHT = 92;

const TOAST_DURATION_DEFAULT = 4000;

// A solid dark pill, centred; colour only on the icon.
const typeConfig: Record<ToastType, { icon: typeof AlertCircle; iconColor: string }> = {
  error: { icon: AlertCircle, iconColor: kitColors.danger },
  success: { icon: CheckCircle, iconColor: kitColors.success },
  warning: { icon: AlertTriangle, iconColor: kitColors.warning },
  info: { icon: Info, iconColor: kitColors.info },
};

interface ToastItemProps {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}

function ToastItem({ toast: toastData, onDismiss }: ToastItemProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;
  const duration = toastData.duration ?? TOAST_DURATION_DEFAULT;
  const config = typeConfig[toastData.type];
  const Icon = config.icon;

  useEffect(() => {
    // Animate in
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();

    // Auto-dismiss
    const timeout = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 20,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start(() => {
        onDismiss(toastData.id);
      });
    }, duration);

    return () => clearTimeout(timeout);
  }, []);

  // A solid pill (never see-through): it sits over glass and over the visit bar's edge.
  return (
    <Animated.View
      style={[glass.shadow, { opacity, transform: [{ translateY }], backgroundColor: glass.toast, borderRadius: 28, maxWidth: 520, alignSelf: 'center' }]}
      className="flex-row items-center pl-[18px] pr-[6px] min-h-[56px] mb-[8px]"
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
    >
      <Icon size={20} color={config.iconColor} />
      <View className="flex-shrink ml-[12px] mr-[4px] py-[10px]">
        <Text className="text-text-primary text-body-md" style={{ fontWeight: '500' }} numberOfLines={2}>{toastData.title}</Text>
        {toastData.message ? <Text className="text-text-secondary text-body-sm" numberOfLines={2}>{toastData.message}</Text> : null}
      </View>
      <Pressable
        onPress={() => onDismiss(toastData.id)}
        className="w-[44px] h-[44px] items-center justify-center"
        accessibilityRole="button"
        accessibilityLabel="Dismiss notification"
        hitSlop={8}
      >
        <X size={16} color={kitColors.icon} />
      </Pressable>
    </Animated.View>
  );
}

/**
 * ToastContainer — renders at the foot of the screen, above the tab bar.
 * Place this in the root layout, inside the main View but after ModeStrip.
 * Uses absolute positioning so it doesn't shift layout.
 */
export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboard();

  if (toasts.length === 0) return null;

  // At the foot, above the tab bar (or the keyboard): the top of every screen is controls
  // (the visit bar, a page's actions), so a toast there always covered something.
  const bottom = keyboard.visible ? keyboard.height + 12 : Math.max(insets.bottom, 8) + TAB_BAR_HEIGHT + 12;
  return (
    <View className="absolute left-0 right-0 z-50 px-xl" style={{ bottom }} pointerEvents="box-none">
      {toasts.slice(-3).map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
      ))}
    </View>
  );
}
