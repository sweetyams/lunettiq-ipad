import { View, Text, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Users, ClipboardList, PhoneCall, FileCheck, Lock, Glasses, UserPlus, LayoutDashboard, Search, Sparkles, SlidersHorizontal, Calendar } from 'lucide-react-native';
import { SIDE_TABS, sideOfRoute, useAppSide } from '@/src/features/floor/useAppSide';
import { useQuickClient } from '@/src/features/clients/useQuickClient';
import { useSessionStore } from '@/src/features/session/useSessionStore';
import { useAuthContext } from '@/src/features/auth/AuthProvider';
import { useUser } from '@clerk/clerk-expo';
import { t as translate, useLangStore, type TKey } from '@/src/i18n';
import { useOperatorStore } from '@/src/features/auth/useOperatorStore';
import { useDesignTokens } from '@/src/features/design';
import { kitColors } from '@/src/ui/kit/colors';
import { useEffect, useState } from 'react';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GlassPane, glass, motion, useGlassPrefs } from '@/src/ui/glass';
import { useLayout, useKeyboardReach } from '@/src/ui/layout';

/**
 * FloatingTabBar — floating glass pill at the bottom (Phase R4).
 *
 * - Frosted warm-white pill over the page, no border, one soft shadow
 * - Icons only, black. Active = thicker stroke on a white tile that glides
 *   from tab to tab (Foundry sidebar's current-row tile); still with Reduce Motion
 * - Profile tab: solid brand circle with white initials
 * - Lock: last item in the pill, after a divider (not an edge tab over content)
 */

interface TabItemConfig {
  key: string;
  label: string;
  icon: typeof Home | null;
}

/** V2 tabs (plan §4). Matched to routes by name; routes not listed here are not tabs. */
const TAB_ITEMS: TabItemConfig[] = [
  { key: 'home', label: 'Floor', icon: Home },
  { key: 'manage', label: 'Today', icon: LayoutDashboard },
  { key: 'appointments', label: 'Schedule', icon: Calendar },
  { key: 'clients', label: 'Clients', icon: Users },
  { key: 'products', label: 'Frames', icon: Glasses },
  { key: 'orders', label: 'Orders', icon: ClipboardList },
  { key: 'follow-ups', label: 'Follow-ups', icon: PhoneCall },
  { key: 'review', label: 'Approvals', icon: FileCheck },
  { key: 'profile', label: 'Profile', icon: null },
];

interface TabBarNavigationState {
  index: number;
  routes: Array<{ key: string; name: string; params?: object }>;
}

interface FloatingTabBarProps {
  state: TabBarNavigationState;
  descriptors: Record<string, { options: Record<string, unknown> }>;
  navigation: {
    emit: (...args: unknown[]) => { defaultPrevented: boolean };
    navigate: (name: string, params?: object) => void;
  };
  badges?: Record<string, number>;
  /** Tab keys to leave out (e.g. Review for staff who can't verify prescriptions). */
  hidden?: string[];
}

/**
 * The bar's round buttons (lock, new client). The size sits on a plain View: a style function
 * on the Pressable itself was dropped, so the button shrank to its icon and hugged the pill's edge.
 */
const roundButton = { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' } as const;

export function FloatingTabBar({ state, descriptors, navigation, badges, hidden }: FloatingTabBarProps) {
  const { lock } = useAuthContext();
  const { colors } = useDesignTokens();
  const { activeOperator } = useOperatorStore();
  const insets = useSafeAreaInsets();
  // Narrow iPads (mini, 11-inch portrait): the desk side has ten controls, so they sit closer.
  const compact = useLayout().size === 'compact';
  const showQuickClient = useQuickClient((st) => st.show);
  const visitActive = useSessionStore((st) => st.mode !== 'idle' && !!st.activeClientId);

  const { user } = useUser();
  const uiLang = useLangStore((st) => st.uiLang);
  // No operator = the device owner unlocked (Face ID); show the signed-in user.
  const operatorName = activeOperator?.name || user?.fullName || user?.primaryEmailAddress?.emailAddress?.split('@')[0] || '';
  const initials = operatorName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';

  // The keyboard must never sit on the bar (seen on an iPad mini: the keyboard's shortcut strip
  // covered the tabs, so nothing could be tapped). A short strip (hardware keyboard attached)
  // lifts the bar above it; the full keyboard hides the bar until it goes away.
  const reach = useKeyboardReach();
  const strip = reach > 0 && reach < 160;
  const bottomOffset = strip ? reach + 8 : Math.max(insets.bottom, 12) + (compact ? 10 : 20);
  const { reduceMotion } = useGlassPrefs();
  // x of each tab inside the pill, measured on layout; the tile glides to the focused one.
  const [tabX, setTabX] = useState<Record<string, number>>({});
  const focusedKey = state.routes[state.index]?.key;
  const focusedName = state.routes[state.index]?.name ?? '';
  // Two sides, one bar: the floor's few moments, or the desk's tabs. A route that lives on
  // one side only (a deep link to Orders, say) pulls the bar to that side.
  const side = useAppSide((st) => st.side);
  const setSide = useAppSide((st) => st.setSide);
  useEffect(() => {
    const s = sideOfRoute(focusedName);
    if (s) setSide(s);
  }, [focusedName, setSide]);
  const other = side === 'floor' ? 'manage' : 'floor';
  const flip = () => {
    setSide(other);
    navigation.navigate(other === 'floor' ? 'home' : 'manage');
  };
  // What's waiting on the desk, shown on the flip control while on the floor.
  const deskCount = side === 'floor' ? SIDE_TABS.manage.reduce((n, k) => n + (k === 'manage' ? 0 : badges?.[k] ?? 0), 0) : 0;
  const tileX = useSharedValue(-1);
  useEffect(() => {
    const x = focusedKey ? tabX[focusedKey] : undefined;
    if (x == null) return;
    if (tileX.value < 0 || reduceMotion) tileX.value = x;
    else tileX.value = withTiming(x, { duration: motion.glideMs, easing: Easing.bezier(...motion.glide) });
  }, [focusedKey, tabX, reduceMotion, tileX]);
  const tileStyle = useAnimatedStyle(() => ({ opacity: tileX.value < 0 ? 0 : 1, transform: [{ translateX: tileX.value }] }));

  if (reach > 0 && !strip) return null;

  return (
    <View className="absolute bottom-0 left-0 right-0" pointerEvents="box-none">
      {/* Main navigation pill — centered */}
      <View
        className="items-center"
        style={{ marginBottom: bottomOffset }}
        pointerEvents="box-none"
      >
        <GlassPane
          radius={38}
          interactive
          style={{
            paddingHorizontal: compact ? 8 : 12,
            paddingVertical: compact ? 8 : 12,
          }}
        >
        <View style={{ gap: compact ? 6 : 16 }} className="flex-row items-center">
          {/* The current tab's white tile, gliding under the icons */}
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: 52, height: 52, borderRadius: 26, backgroundColor: glass.tile }, glass.tileShadow, tileStyle]} />
          {SIDE_TABS[side].map((name) => {
            const index = state.routes.findIndex((r) => r.name === name);
            const route = state.routes[index];
            const tabItem = TAB_ITEMS.find((t) => t.key === name);
            if (!route || !tabItem || hidden?.includes(tabItem.key)) return null;
            // On the floor, Clients is "find someone".
            const Icon = side === 'floor' && name === 'clients' ? Search : tabItem.icon;

            const descriptor = descriptors[route.key];
            const isFocused = state.index === index;
            const badge = badges?.[tabItem.key] ?? 0;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (event.defaultPrevented) return;
              // Clients with no visit going always opens on the list. Its stack could still hold an
              // ended visit's screen, and Search landed on "No visit in progress" with no way back.
              if (name === 'clients' && !visitActive) {
                navigation.navigate('clients', { screen: 'index' });
                return;
              }
              if (!isFocused) navigation.navigate(route.name, route.params);
            };

            const onLongPress = () => {
              navigation.emit({ type: 'tabLongPress', target: route.key });
            };

            const isProfile = tabItem.key === 'profile';

            return (
              <Pressable
                key={route.key}
                onLayout={(e) => { const x = e.nativeEvent.layout.x; setTabX((m) => (m[route.key] === x ? m : { ...m, [route.key]: x })); }}
                onPress={onPress}
                onLongPress={onLongPress}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={(descriptor?.options?.tabBarAccessibilityLabel as string) ?? translate(uiLang, `tabs.${tabItem.key}` as TKey)}
                style={({ pressed }) => ({
                  opacity: pressed ? 0.6 : 1,
                  transform: [{ scale: pressed ? 0.9 : 1 }],
                })}
              >
                <View className="relative items-center justify-center">
                  {/* Active bg circle — always same size */}
                  <View
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 26,
                      backgroundColor: 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {isProfile ? (
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 17,
                          backgroundColor: colors.brand,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text style={{ color: colors.brandText, fontSize: 14, fontWeight: '700' }}>
                          {initials}
                        </Text>
                      </View>
                    ) : (
                      Icon && (
                        <Icon
                          size={26}
                          color={kitColors.text}
                          strokeWidth={isFocused ? 2.4 : 1.6}
                        />
                      )
                    )}
                  </View>

                  {/* Notification badge */}
                  {badge > 0 && (
                    <View
                      style={{
                        position: 'absolute',
                        top: 2,
                        right: 2,
                        minWidth: 20,
                        height: 20,
                        borderRadius: 10,
                        // Found UI: counts are quiet near-black pills; red is for problems only.
                        backgroundColor: kitColors.primary,
                        borderWidth: 2,
                        borderColor: kitColors.inverse,
                        alignItems: 'center',
                        justifyContent: 'center',
                        paddingHorizontal: 4,
                      }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '600', color: kitColors.inverse }}>
                        {badge > 99 ? '99+' : badge}
                      </Text>
                    </View>
                  )}
                </View>
              </Pressable>
            );
          })}

          {/* Lock lives inside the bar, after a hairline divider (Builder toolbar
              grouping). It used to be an edge tab floating over content, where a tap
              near the right end of a row locked the iPad by accident. */}
          <View style={{ width: 1, height: 28, backgroundColor: glass.hairline }} />
          {/* Flip to the other side of the app. */}
          <Pressable
            onPress={flip}
            accessibilityRole="button"
            accessibilityLabel={translate(uiLang, other === 'floor' ? 'tabs.flipFloorA11y' : 'tabs.flipManageA11y')}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <View style={{ height: 52, borderRadius: 26, paddingHorizontal: compact ? 14 : 18, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: glass.chip }}>
            {other === 'floor' ? <Sparkles size={20} color={kitColors.text} strokeWidth={1.6} /> : <SlidersHorizontal size={20} color={kitColors.text} strokeWidth={1.6} />}
            <Text style={{ color: kitColors.text, fontSize: 16, fontWeight: '500' }}>{translate(uiLang, other === 'floor' ? 'tabs.flipFloor' : 'tabs.flipManage')}</Text>
            {deskCount > 0 ? (
              <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: kitColors.primary }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: kitColors.inverse }}>{deskCount > 99 ? '99+' : deskCount}</Text>
              </View>
            ) : null}
            </View>
          </Pressable>
          {/* New client from any desk screen (gap checklist: "create customer reachable from any page"). On the floor it is a moment on Home. */}
          {side === 'manage' ? <Pressable
            onPress={() => showQuickClient()}
            accessibilityRole="button"
            accessibilityLabel={translate(uiLang, 'tabs.newClient')}
            hitSlop={4}
          >
            {({ pressed }) => (
              <View style={[roundButton, pressed ? { backgroundColor: glass.tile } : null]}>
                <UserPlus size={24} color={kitColors.text} strokeWidth={1.6} />
              </View>
            )}
          </Pressable> : null}
          <Pressable
            onPress={lock}
            accessibilityRole="button"
            accessibilityLabel="Lock the iPad and switch user"
            hitSlop={4}
          >
            {({ pressed }) => (
              <View style={[roundButton, pressed ? { backgroundColor: glass.tile } : null]}>
                <Lock size={22} color={kitColors.icon} strokeWidth={1.6} />
              </View>
            )}
          </Pressable>
        </View>
        </GlassPane>
      </View>

    </View>
  );
}
