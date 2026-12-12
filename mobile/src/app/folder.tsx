import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Field,
  FormBody,
  FormLoading,
  FormMessage,
  FormScreen,
  IconNameFields,
  LoadFailed,
  useClose,
  useLoad,
} from '@/components/form';
import { InkBox, InkButton } from '@/components/ink';
import { ConfirmDialog } from '@/components/PennyDialogs';
import { newId } from '@/lib/id';
import { deleteFolder, getStructure, saveFolder, type Structure } from '@/lib/plan';
import { fonts, usePalette } from '@/lib/theme';
import type { CategoryGroup } from '@/lib/types';

/** Make a folder, or edit one (`?id=`). */
export default function FolderScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const close = useClose();
  const { data, failed, reload } = useLoad(getStructure);
  const folder = data?.groups.find((g) => g.id === id);
  return (
    <FormScreen title={id ? 'Edit folder' : 'New folder'}>
      {failed ? (
        <LoadFailed onRetry={reload} />
      ) : !data ? (
        <FormLoading />
      ) : id && !folder ? (
        <FormMessage text="This folder was already deleted." label="Go back" onPress={close} />
      ) : (
        <Form folder={folder} structure={data} onDone={close} />
      )}
    </FormScreen>
  );
}

type FormProps = { folder: CategoryGroup | undefined; structure: Structure; onDone: () => void };

function Form({ folder, structure, onDone }: FormProps) {
  const p = usePalette();
  // Subs follow their main category, so only main ones are listed.
  const mains = structure.categories.filter((c) => !c.archived && !c.parent_id);
  const [id] = useState(() => folder?.id ?? newId());
  const [icon, setIcon] = useState(folder?.icon ?? '📁');
  const [name, setName] = useState(folder?.name ?? '');
  const [ticked, setTicked] = useState(() => mains.filter((c) => folder && c.group_id === folder.id).map((c) => c.id));
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function run(kind: 'save' | 'delete', action: () => Promise<string | null>) {
    if (busy) return;
    setError(null);
    setBusy(kind);
    const problem = await action();
    setBusy(null);
    if (problem) setError(problem);
    else onDone();
  }

  function save() {
    Keyboard.dismiss();
    if (!name.trim()) return setError('Give the folder a name.');
    run('save', () => saveFolder(id, !folder, { name: name.trim(), icon: icon.trim() || '📁' }, ticked));
  }

  return (
    <>
      <FormBody
        saveLabel={folder ? 'Save changes' : 'Create folder'}
        onSave={save}
        saving={busy === 'save'}
        disabled={busy !== null}
        error={error}>
        <InkBox style={styles.card}>
          <IconNameFields
            icon={icon}
            onIcon={setIcon}
            name={name}
            onName={setName}
            placeholder="Subscriptions"
            autoFocus={!folder}
          />
          {mains.length > 0 && (
            <Field
              label="Categories in this folder"
              hint="A folder’s budget is the total of the categories in it. Ticking one that’s in another folder moves it here.">
              <View style={[styles.list, { borderColor: p.ink }]}>
                {mains.map((c, i) => {
                  const on = ticked.includes(c.id);
                  const other = c.group_id !== folder?.id && structure.groups.find((g) => g.id === c.group_id);
                  return (
                    <Pressable
                      key={c.id}
                      accessibilityRole="checkbox"
                      accessibilityLabel={c.name}
                      accessibilityState={{ checked: on }}
                      onPress={() => setTicked(on ? ticked.filter((t) => t !== c.id) : [...ticked, c.id])}
                      style={[styles.row, i > 0 && { borderTopWidth: 1, borderColor: p.line }]}>
                      <View style={[styles.box, { borderColor: p.ink, backgroundColor: on ? p.blue : p.card }]}>
                        {on && (
                          <Text maxFontSizeMultiplier={1} style={[styles.tick, { color: p.onAccent }]}>
                            ✓
                          </Text>
                        )}
                      </View>
                      <Text numberOfLines={1} style={[styles.name, { color: p.ink }]}>
                        {c.icon} {c.name}
                      </Text>
                      {other && <Text style={[styles.small, { color: p.inkSoft }]}>in {other.name}</Text>}
                    </Pressable>
                  );
                })}
              </View>
            </Field>
          )}
        </InkBox>
        {folder && (
          <InkButton
            label="Delete folder"
            kind="danger"
            busy={busy === 'delete'}
            disabled={busy !== null}
            onPress={() => setConfirmDelete(true)}
          />
        )}
      </FormBody>
      {confirmDelete && folder && (
        <ConfirmDialog
          message={`Delete the “${folder.name}” folder? What’s in it is kept, just no longer in a folder.`}
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false);
            run('delete', () => deleteFolder(id));
          }}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 16 },
  list: { borderWidth: 2, borderRadius: 14 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tick: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 18 },
  name: { fontFamily: fonts.body, fontSize: 16, flex: 1 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 12 },
});
