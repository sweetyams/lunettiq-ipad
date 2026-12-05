# Lunettiq iPad: design language "Gallery" (Phase G, 2026-12-04)

Replaces R8/R9 (see doc 09). R9 put grey translucent boxes, hairlines and a fake card stack on a two-colour gradient: glass with nothing behind it to blur reads as cheap. The owner's references (VidGen onboarding, a therapy-app concept, Function, a "D" brand card, Timeblok, an energy "Solutions" page) share one idea: **a quiet room, a few large things in it, and type doing the work.**

## Principles

1. **One room per screen.** The ground is a deep warm graphite with a single soft light falling into it (like a gallery spot). No second colour, no visible gradient bands.
2. **Few things, large.** A screen shows one lead object and a handful of supporting ones. Size and position make the hierarchy, not borders, boxes or colour.
3. **Ask, don't list.** Where a screen is a menu of starts, it becomes one question with its answers ("Who's walking in?" → *Someone new* · *A client*). The question is the interface.
4. **Plates, not boxes.** Supporting content sits on plates: a fill a shade lighter than the room, large radius, **no border, no shadow line**. Rows inside are separated by space, not rules.
5. **Glass only where something floats over something.** Tab bar, chips on an aura or photo, sheets, floating controls. Real blur, dark tint, a faint top highlight. Never a translucent box on a flat ground.
6. **Light is the image.** Lead cards are *auras*: a soft, heavily blurred light field (warm amber into rose or into slate), standing in for photography until we have store/frame photos. Text sits bottom-left on them.
7. **Quiet motion.** Things rise 12 pt and fade in once, in reading order; cards give under the finger; the room's light drifts very slowly. Nothing bounces, nothing loops on content. Reduce Motion stops all of it.

## Decisions

| Element | Decision |
|---|---|
| Ground | `#12100E` → `#1A1612` (top to foot), one warm light pool (`#6B4A32`, 55%) top right, drifting. That's all. |
| Text | White at three strengths: 100% (lead), 62% (support), 40% (quiet). No grey hex, no coloured text except status. |
| Type | System (SF). Headlines mix weights in one line: light 300 for the frame, medium 500 for the fact ("Friday, *3 visits*"). Display 56/44/32. Eyebrows: 14 px sentence case at 62% with a small dot, not uppercase tracked labels. |
| Plates | `rgba(255,255,255,0.045)`, radius 28, padding 28, no border. Pressed: 0.08. |
| Rows | 64 pt min, no dividers; counts are plain light numerals on the right; chevrons at 40%. |
| Lead card (aura) | Radius 32, min 320 pt, SVG radial light inside, chip top-left (glass), title bottom-left in display weight, answers as pills. |
| Buttons | Primary: white pill, ink text, optional round arrow. Secondary: glass pill (white 10%), no border. Tertiary: text only. |
| Chips | Glass pill, 32 pt, 13 px medium, optional leading icon or dot. |
| Status | A 6 pt dot in the status colour + plain text. Badges only for problems (late). |
| Glass | expo-blur intensity 80, tint dark, fill `rgba(28,24,20,0.55)`, top hairline `rgba(255,255,255,0.12)`. Solid `#1C1915` under Reduce Transparency. |
| Corners | 32 lead cards and sheets, 28 plates, pills fully round. |
| Motion | Rise: 12 pt, 600 ms, `cubic-bezier(0.22,1,0.36,1)`, 60 ms stagger. Press: scale 0.98 spring. Light drift 60 s. |

## Amended by doc 11 (same day)

The floor side's ground is now a drifting mauve / ember / dusk-blue field and its cards are frosted glass; aura (gradient) cards are retired from Home. Rule: light in the ground or in the cards, never both.

## What it is not

No hairline borders around panels. No stacked fake layers. No uppercase micro-labels on every block. No more than one primary (white) action per screen. No two-colour gradients.

## Rollout

- G1 ✅ this doc.
- G2 ✅ Tokens and shared kit (ground, text, plate, glass, buttons, chips, rows, header) so every screen moves at once.
- G3 ✅ Today as the first experience screen (question-led aura card, headline with the day's facts, plates for status and traffic).
- G4 Screen-by-screen. ✅ Clients, client profile, Orders, Frames, Follow-ups, Approvals, Profile (green switches, soft red danger pills, no rules in key/value rows). ⬜ Sign-in, Schedule, visit and checkout sheet. Rx eye tables keep their rules (they are tables).
- G5 Photography: replace auras with store/frame imagery once the owner supplies it.
