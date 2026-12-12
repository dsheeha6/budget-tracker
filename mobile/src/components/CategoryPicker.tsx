import { Pressable, StyleSheet, Text, View } from 'react-native';

import { InkBox } from '@/components/ink';
import { fonts, usePalette } from '@/lib/theme';
import type { Category, CategoryGroup } from '@/lib/types';

const COLUMNS = 3;

type Props = {
  categories: Category[];
  groups: CategoryGroup[];
  value: string;
  onChange: (id: string) => void;
};

/** Grid of big category buttons; one tap picks. Folders are listed under their name. */
export function CategoryPicker({ categories, groups, value, onChange }: Props) {
  const p = usePalette();
  const groupIds = new Set(groups.map((g) => g.id));
  // A sub category shows in its main category's folder.
  const folderOf = (c: Category) =>
    c.parent_id ? (categories.find((m) => m.id === c.parent_id)?.group_id ?? null) : c.group_id;
  const sections = [
    {
      key: 'loose',
      title: null as string | null,
      items: categories.filter((c) => {
        const folder = folderOf(c);
        return !folder || !groupIds.has(folder);
      }),
    },
    ...groups.map((g) => ({
      key: g.id,
      title: `${g.icon} ${g.name}`,
      items: categories.filter((c) => folderOf(c) === g.id),
    })),
  ].filter((s) => s.items.length > 0);

  return (
    <View style={{ gap: 14 }}>
      {sections.map((section) => (
        <View key={section.key} style={{ gap: 10 }}>
          {section.title && <Text style={[styles.folder, { color: p.inkSoft }]}>{section.title}</Text>}
          {rows(section.items).map((row) => (
            <View key={row[0].id} style={styles.row}>
              {row.map((c) => (
                <Tile key={c.id} category={c} selected={c.id === value} onPress={() => onChange(c.id)} />
              ))}
              {/* Keeps a short last row lined up with the ones above. */}
              {Array.from({ length: COLUMNS - row.length }, (_, i) => (
                <View key={i} style={{ flex: 1 }} />
              ))}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function rows(items: Category[]): Category[][] {
  const out: Category[][] = [];
  for (let i = 0; i < items.length; i += COLUMNS) out.push(items.slice(i, i + COLUMNS));
  return out;
}

// Inked tile; the picked one is pressed into its shadow and filled blue.
function Tile({ category: c, selected, onPress }: { category: Category; selected: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={c.name}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={{ flex: 1 }}>
      {({ pressed }) => {
        const down = selected || pressed;
        return (
          <View style={down && { transform: [{ translateX: 2 }, { translateY: 2 }] }}>
            <InkBox
              fill={selected ? p.blue : p.card}
              radius={16}
              strokeWidth={selected ? 2.5 : 2}
              shadow={down ? 0 : 2}
              style={styles.tile}>
              <View style={[styles.icon, { backgroundColor: selected ? p.card : `${c.color}26` }]}>
                <Text maxFontSizeMultiplier={1} style={styles.iconMark}>
                  {c.icon}
                </Text>
              </View>
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
                style={[styles.name, { color: selected ? p.onAccent : p.ink }]}>
                {c.name}
              </Text>
            </InkBox>
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  folder: { fontFamily: fonts.hand, fontSize: 14, paddingHorizontal: 4 },
  row: { flexDirection: 'row', gap: 10 },
  tile: { minHeight: 78, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 9 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  iconMark: { fontSize: 19, lineHeight: 25 },
  name: { fontFamily: fonts.hand, fontSize: 14 },
});
