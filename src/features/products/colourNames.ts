/**
 * A swatch colour for a frame colour that arrives with a name only ("TORTOISE", "Crystal blue").
 * The store's own swatch (image or hex) always wins; this stands in when it has none, so the
 * colour picker is still dots and not photos. Product colours, not UI colours. Pure, tested.
 */
const NAMED: [RegExp, string, string?][] = [
  [/tortoise|tortue|havana|ecaille|écaille/, '#6B4423', '#1E1410'],
  [/black|noir|onyx|jet/, '#111111'],
  [/white|blanc|ivory|ivoire/, '#F4F1EA'],
  [/crystal|clear|transparent|cristal/, '#E6ECEF'],
  [/navy|marine|midnight/, '#1B2A4A'],
  [/blue|bleu|azur|cobalt/, '#2F5FA8'],
  [/olive|khaki|kaki/, '#6B6B3A'],
  [/green|vert|emerald|sage|forest/, '#3F6B4F'],
  [/burgundy|bordeaux|wine|oxblood/, '#5E1F2B'],
  [/red|rouge|cherry|crimson/, '#B3261E'],
  [/pink|rose|blush/, '#E3A6B4'],
  [/purple|violet|lilac|plum|mauve/, '#6F4A8E'],
  [/honey|miel|amber|ambre|caramel|cognac|whisky|whiskey/, '#B9772E'],
  [/champagne|sand|sable|beige|nude|cream|crème/, '#D9C6A5'],
  [/brown|brun|marron|chocolate|espresso|tobacco|tabac/, '#5A3A22'],
  [/orange|rust|rouille|terracotta/, '#C8632B'],
  [/yellow|jaune|lemon|mustard|moutarde/, '#D9B13B'],
  [/gold|or\b|doré|dore/, '#C6A75E'],
  [/silver|argent|chrome|steel|acier/, '#B8BCC2'],
  [/gunmetal|graphite|charcoal|anthracite/, '#3C4047'],
  [/grey|gray|gris|smoke|fumé|fume/, '#8B9097'],
];

/** The hex (and second tone, for two-tone colours) a colour name stands for; null when the name says nothing. */
export function colourFromName(name: string | null | undefined): { hex: string; hex2: string | null } | null {
  const n = (name ?? '').trim().toLowerCase();
  if (!n) return null;
  for (const [re, hex, hex2] of NAMED) if (re.test(n)) return { hex, hex2: hex2 ?? null };
  return null;
}
