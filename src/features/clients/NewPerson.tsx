/**
 * Someone new, in the same room as Find (doc 11): no sheet. What was typed into the
 * search becomes the name (or the phone), a few large fields, and the visit starts.
 * A name is optional: "Start without a name" opens a guest profile.
 */
import { useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { useCreateClient, duplicatesFromError } from '@/src/api/useCreateClient';
import { useUpdateClient } from '@/src/api/useClients';
import type { DuplicateClient } from '@/src/api/duplicateCheck';
import { useSessionStore } from '@/src/features/session/useSessionStore';
import { DRAFT_TAG, guestName } from './QuickClientSheet';
import { Avatar } from '@/src/ui/Avatar';
import { Button, formatPhone, kitColors } from '@/src/ui/kit';
import { GlassPane, PressCard, Rise } from '@/src/ui/glass';
import { toast } from '@/src/ui/useToastStore';
import { useT, useLangStore } from '@/src/i18n';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What was typed in the search, as the first guess for the new person. Pure, tested. */
export function seedFromQuery(q: string): { firstName: string; lastName: string; phone: string; email: string } {
  const t = q.trim();
  if (!t) return { firstName: '', lastName: '', phone: '', email: '' };
  if (EMAIL.test(t)) return { firstName: '', lastName: '', phone: '', email: t };
  if (/^[\d\s().+-]{7,}$/.test(t)) return { firstName: '', lastName: '', phone: t, email: '' };
  const [first, ...rest] = t.split(/\s+/);
  const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  return { firstName: cap(first ?? ''), lastName: rest.map(cap).join(' '), phone: '', email: '' };
}

/** No line height on a field: iOS drops typed text below the placeholder when one is set. */
const INPUT = { flex: 1, fontSize: 18, paddingVertical: 0 } as const;

function BigField({ value, onChangeText, placeholder, error, ...rest }: {
  value: string; onChangeText: (v: string) => void; placeholder: string; error?: string | null;
  keyboardType?: 'default' | 'phone-pad' | 'email-address'; autoCapitalize?: 'none' | 'words'; autoFocus?: boolean;
}) {
  return (
    <View className="flex-1 gap-[6px]">
      <GlassPane radius={32} frost flat className="h-[64px] px-[26px]">
        <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={kitColors.textTertiary}
          className="text-text-primary" style={INPUT} autoCorrect={false} accessibilityLabel={placeholder} {...rest} />
      </GlassPane>
      {error ? <Text className="text-body-sm text-error px-[26px]">{error}</Text> : null}
    </View>
  );
}

export function NewPerson({ query, onBack }: { query: string; onBack: () => void }) {
  const tr = useT();
  const lang = useLangStore((s) => s.uiLang);
  const router = useRouter();
  const create = useCreateClient();
  const update = useUpdateClient();
  const seed = seedFromQuery(query);
  const [firstName, setFirstName] = useState(seed.firstName);
  const [lastName, setLastName] = useState(seed.lastName);
  const [phone, setPhone] = useState(seed.phone);
  const [email, setEmail] = useState(seed.email);
  const [dupes, setDupes] = useState<DuplicateClient[] | null>(null);

  const emailError = email.trim() && !EMAIL.test(email.trim()) ? tr('find.badEmail') : null;
  const phoneError = phone.trim() && phone.replace(/\D/g, '').length < 10 ? tr('find.badPhone') : null;
  const named = !!firstName.trim() && !!lastName.trim();
  const busy = create.isPending;

  const begin = (id: string, name: string) => {
    const { mode, activeClientName, startSession } = useSessionStore.getState();
    if (mode !== 'idle') {
      toast.warning(tr('floor.visitOpenTitle'), tr('floor.visitOpenBody', { name: activeClientName ?? '' }));
      router.push(`/clients/${id}`);
      return;
    }
    startSession(id, name);
    router.push(`/clients/${id}/session`);
  };

  const save = async (guest: boolean, force = false) => {
    if (busy || emailError || phoneError) return;
    const g = guest ? guestName(new Date(), lang) : null;
    const fn = g?.firstName ?? firstName.trim();
    const ln = g?.lastName ?? lastName.trim();
    try {
      const c = await create.mutateAsync({ firstName: fn, lastName: ln, email: email.trim() || undefined, phone: phone.trim() || undefined, preferredLanguage: lang, force });
      if (g) await update.mutateAsync({ id: c.id, data: { tags: [DRAFT_TAG] } }).catch(() => undefined);
      begin(c.id, g ? fn : `${fn} ${ln}`);
    } catch (e) {
      const found = duplicatesFromError(e);
      if (found) { setDupes(found); return; }
      toast.error(tr('find.addFailed'), e instanceof Error ? e.message : undefined);
    }
  };

  return (
    <View className="w-full gap-[28px]" style={{ maxWidth: 680 }}>
      <Rise order={0} className="items-center gap-[12px]">
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={tr('find.back')} hitSlop={12} className="flex-row items-center gap-[8px] min-h-[44px]">
          <ArrowLeft size={18} color={kitColors.icon} strokeWidth={1.6} />
          <Text className="text-body-md text-text-secondary">{tr('find.back')}</Text>
        </Pressable>
        <Text className="text-display-xl text-text-primary text-center" style={{ fontWeight: '300' }}>
          {tr('find.meetLead')} <Text style={{ fontWeight: '500' }}>{firstName.trim() || tr('find.meetYou')}</Text>
        </Text>
        <Text className="text-body-lg text-text-secondary text-center">{tr('find.meetHint')}</Text>
      </Rise>

      {dupes ? (
        <Rise order={1} className="gap-[10px]">
          <Text className="text-body-md text-text-secondary px-[8px]">{tr('find.already')}</Text>
          {dupes.map((d) => {
            const [f, ...l] = (d.fullName || '').split(' ');
            return (
              <PressCard key={d.id} onPress={() => begin(d.id, d.fullName)} accessibilityLabel={d.fullName}>
                <GlassPane radius={28} frost flat className="flex-row items-center gap-[16px] pl-[20px] pr-[14px] py-[14px]">
                  <Avatar firstName={f ?? ''} lastName={l.join(' ')} size="md" />
                  <View className="flex-1">
                    <Text className="text-body-lg text-text-primary" numberOfLines={1}>{d.fullName || tr('clients.noName')}</Text>
                    <Text className="text-body-sm text-text-secondary" numberOfLines={1}>{[d.email, formatPhone(d.phone)].filter(Boolean).join(' · ')}</Text>
                  </View>
                  <Button label={tr('find.useThis')} size="sm" variant="primary" onPress={() => begin(d.id, d.fullName)} />
                </GlassPane>
              </PressCard>
            );
          })}
          <View className="items-center pt-[8px]"><Button label={tr('find.createAnyway')} variant="ghost" onPress={() => { setDupes(null); void save(false, true); }} /></View>
        </Rise>
      ) : (
        <>
          <Rise order={1} className="gap-[12px]">
            <View className="flex-row gap-[12px]">
              <BigField value={firstName} onChangeText={setFirstName} placeholder={tr('find.firstName')} autoCapitalize="words" autoFocus={!seed.firstName} />
              <BigField value={lastName} onChangeText={setLastName} placeholder={tr('find.lastName')} autoCapitalize="words" autoFocus={!!seed.firstName && !seed.lastName} />
            </View>
            <View className="flex-row gap-[12px]">
              <BigField value={phone} onChangeText={setPhone} placeholder={tr('find.phone')} keyboardType="phone-pad" error={phoneError} />
              <BigField value={email} onChangeText={setEmail} placeholder={tr('find.email')} keyboardType="email-address" autoCapitalize="none" error={emailError} />
            </View>
          </Rise>
          <Rise order={2} className="items-center gap-[14px]">
            <PressCard onPress={named ? () => void save(false) : undefined} accessibilityLabel={tr('clients.startVisit')}>
              <View className={`flex-row items-center gap-[14px] h-[64px] rounded-full bg-accent pl-[30px] pr-[8px] ${named && !busy ? '' : 'opacity-40'}`}>
                <Text className="text-body-xl font-medium text-accent-text">{tr('clients.startVisit')}</Text>
                <View className="w-[48px] h-[48px] rounded-full items-center justify-center" style={{ backgroundColor: kitColors.inverse }}>
                  <ArrowRight size={20} color={kitColors.text} strokeWidth={1.75} />
                </View>
              </View>
            </PressCard>
            <View style={{ alignSelf: 'center' }}><Button label={tr('find.noName')} variant="ghost" onPress={() => void save(true)} /></View>
          </Rise>
        </>
      )}
    </View>
  );
}
