/**
 * The tray with no client yet (doc 11): a button that shows how many frames are in it,
 * and a sheet with the frames, what staff know about the person, and the two ways out:
 * save them as a new client, or link the tray to someone already on file. Typing a name,
 * phone or email looks for existing clients as you go, so nobody is added twice.
 */
import { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { ShoppingBag, Trash2 } from 'lucide-react-native';
import { useClients } from '@/src/api/useClients';
import { useCreateClient, duplicatesFromError } from '@/src/api/useCreateClient';
import { useSessionStore } from '@/src/features/session/useSessionStore';
import { guestHasContent, guestQuery, handGuestTrayTo, useGuestTrayStore } from './useGuestTrayStore';
import { Avatar } from '@/src/ui/Avatar';
import { FramePhoto } from '@/src/ui/FramePhoto';
import { Button, Sheet, TextField, VerdictPicker, formatPhone, kitColors } from '@/src/ui/kit';
import { glass } from '@/src/ui/glass';
import { toast } from '@/src/ui/useToastStore';
import { useT, useLangStore } from '@/src/i18n';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Match { id: string; name: string; detail: string }

/** "Tray · 2" outside a visit. Opens the guest tray. */
export function GuestTrayButton() {
  const tr = useT();
  const count = useGuestTrayStore((s) => s.frames.length);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button label={count ? tr('tray.buttonCount', { count }) : tr('tray.button')} icon={ShoppingBag} variant={count ? 'primary' : 'secondary'} onPress={() => setOpen(true)} />
      {open ? <GuestTraySheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function GuestTraySheet({ onClose }: { onClose: () => void }) {
  const tr = useT();
  const lang = useLangStore((s) => s.uiLang);
  const router = useRouter();
  const { frames, details, remove, setVerdict, setDetails, clear } = useGuestTrayStore();
  const create = useCreateClient();
  /** Clients Foundry says look like this person when saving (its own duplicate check). */
  const [dupes, setDupes] = useState<Match[] | null>(null);

  // Look for them on file as details are typed.
  const [find, setFind] = useState('');
  const typed = find.trim().length >= 2 ? find.trim() : guestQuery(details);
  const [q, setQ] = useState(typed);
  useEffect(() => {
    const timer = setTimeout(() => setQ(typed), 300);
    return () => clearTimeout(timer);
  }, [typed]);
  const { data: found, isFetching } = useClients(q ? { q, limit: 5 } : { limit: 1 });
  const onFile: Match[] = (q ? found?.clients ?? [] : []).map((c) => ({
    id: c.id,
    name: [c.firstName, c.lastName].filter(Boolean).join(' ') || tr('clients.noName'),
    detail: [c.email, formatPhone(c.phone)].filter(Boolean).join(' · '),
  }));
  const matches = dupes ?? onFile;

  const emailError = details.email.trim() && !EMAIL.test(details.email.trim()) ? tr('find.badEmail') : null;
  const phoneError = details.phone.trim() && details.phone.replace(/\D/g, '').length < 10 ? tr('find.badPhone') : null;
  const named = !!details.firstName.trim() && !!details.lastName.trim();

  const hand = (id: string, name: string) => {
    if (!handGuestTrayTo(id, name)) {
      toast.warning(tr('floor.visitOpenTitle'), tr('floor.visitOpenBody', { name: useSessionStore.getState().activeClientName ?? '' }));
      return;
    }
    onClose();
    router.push(`/clients/${id}/session`);
  };

  const save = async (force = false) => {
    if (!named || emailError || phoneError || create.isPending) return;
    const fn = details.firstName.trim();
    const ln = details.lastName.trim();
    try {
      const c = await create.mutateAsync({ firstName: fn, lastName: ln, email: details.email.trim() || undefined, phone: details.phone.trim() || undefined, preferredLanguage: lang, force });
      hand(c.id, `${fn} ${ln}`);
    } catch (e) {
      const d = duplicatesFromError(e);
      if (d) {
        setDupes(d.map((x) => ({ id: x.id, name: x.fullName || tr('clients.noName'), detail: [x.email, formatPhone(x.phone)].filter(Boolean).join(' · ') })));
        return;
      }
      toast.error(tr('find.addFailed'), e instanceof Error ? e.message : undefined);
    }
  };

  return (
    <Sheet visible onClose={onClose} title={tr('tray.title')} subtitle={tr('tray.subtitle')} wide
      primary={{ label: dupes ? tr('find.createAnyway') : tr('tray.saveNew'), onPress: () => void save(!!dupes), disabled: !named || !!emailError || !!phoneError, loading: create.isPending }}
      secondary={{ label: tr('tray.keep'), onPress: onClose }}
      danger={guestHasContent(frames, details) ? { label: tr('tray.clear'), onPress: () => { clear(); setDupes(null); } } : undefined}
      footerNote={named ? undefined : tr('tray.needName')}>
      <View className="gap-[28px]">
        <View className="gap-[10px]">
          <Text className="text-body-md text-text-secondary">{frames.length ? tr('tray.frames', { count: frames.length }) : tr('tray.empty')}</Text>
          {frames.map((f) => (
            <View key={f.id} className="flex-row items-center gap-[14px] rounded-[20px] p-[12px]" style={{ backgroundColor: glass.row }}>
              <View className="w-[60px] h-[75px] rounded-[14px] overflow-hidden">{f.imageUrl ? <FramePhoto url={f.imageUrl} width={144} /> : null}</View>
              <View className="flex-1 gap-[8px]">
                <Text className="text-body-lg text-text-primary" numberOfLines={1}>{f.productName}</Text>
                <VerdictPicker value={f.verdict} onChange={(v) => setVerdict(f.id, v)} label={f.productName} />
              </View>
              <Pressable onPress={() => remove(f.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr('tray.remove', { name: f.productName })} className="w-[44px] h-[44px] items-center justify-center">
                <Trash2 size={18} color={kitColors.iconMuted} />
              </Pressable>
            </View>
          ))}
        </View>

        <View className="gap-[10px]">
          <Text className="text-heading-md text-text-primary">{tr('tray.onFile')}</Text>
          <Text className="text-body-sm text-text-tertiary">{tr('tray.onFileHint')}</Text>
          <TextField label={tr('tray.findLabel')} value={find} onChangeText={(v) => { setDupes(null); setFind(v); }} autoCapitalize="words" autoCorrect={false} placeholder={tr('tray.findHint')} />
          {q || dupes ? (
          <View className="gap-[10px]">
            {matches.length === 0 ? (
              <Text className="text-body-sm text-text-tertiary">{isFetching ? tr('find.searching') : tr('tray.noneOnFile', { q })}</Text>
            ) : matches.map((m) => {
              const [first, ...rest] = m.name.split(' ');
              return (
                <View key={m.id} className="flex-row items-center gap-[14px] rounded-[20px] pl-[14px] pr-[12px] py-[12px]" style={{ backgroundColor: glass.row }}>
                  <Avatar firstName={first ?? ''} lastName={rest.join(' ')} size="md" />
                  <View className="flex-1">
                    <Text className="text-body-lg text-text-primary" numberOfLines={1}>{m.name}</Text>
                    {m.detail ? <Text className="text-body-sm text-text-secondary" numberOfLines={1}>{m.detail}</Text> : null}
                  </View>
                  <Button label={tr('tray.link')} size="sm" onPress={() => hand(m.id, m.name)} />
                </View>
              );
            })}
          </View>
          ) : null}
        </View>

        <View className="gap-[12px]">
          <Text className="text-heading-md text-text-primary">{tr('tray.who')}</Text>
          <Text className="text-body-sm text-text-tertiary">{tr('tray.whoHint')}</Text>
          <View className="flex-row gap-[12px]">
            <TextField className="flex-1" label={tr('find.firstName')} value={details.firstName} onChangeText={(v) => { setDupes(null); setDetails({ firstName: v }); }} autoCapitalize="words" autoCorrect={false} />
            <TextField className="flex-1" label={tr('find.lastName')} value={details.lastName} onChangeText={(v) => { setDupes(null); setDetails({ lastName: v }); }} autoCapitalize="words" autoCorrect={false} />
          </View>
          <View className="flex-row gap-[12px]">
            <TextField className="flex-1" label={tr('find.phone')} value={details.phone} onChangeText={(v) => { setDupes(null); setDetails({ phone: v }); }} keyboardType="phone-pad" error={phoneError} />
            <TextField className="flex-1" label={tr('find.email')} value={details.email} onChangeText={(v) => { setDupes(null); setDetails({ email: v }); }} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} error={emailError} />
          </View>
          <TextField label={tr('tray.notes')} value={details.notes} onChangeText={(v) => setDetails({ notes: v })} multiline placeholder={tr('tray.notesHint')} />
        </View>

      </View>
    </Sheet>
  );
}
