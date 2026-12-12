import { useState } from 'react';
import { Keyboard } from 'react-native';

import { AmountCard, FormBody, FormLoading, FormScreen, LoadFailed, useClose, useLoad } from '@/components/form';
import { parseMoney } from '@/lib/money';
import { getSettings, saveSettings, type Settings } from '@/lib/profile';

/** One budget for the whole month, in place of adding up the categories. */
export default function OverallBudget() {
  const close = useClose();
  const { data, failed, reload } = useLoad(getSettings);
  return (
    <FormScreen title="Overall budget">
      {failed ? <LoadFailed onRetry={reload} /> : data ? <Form settings={data} onDone={close} /> : <FormLoading />}
    </FormScreen>
  );
}

function Form({ settings, onDone }: { settings: Settings; onDone: () => void }) {
  const current = settings.monthly_budget;
  const [amount, setAmount] = useState(current === null ? '' : Number(current).toFixed(2));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (busy) return;
    Keyboard.dismiss();
    const monthly_budget = amount === '' ? null : parseMoney(amount);
    if (Number.isNaN(monthly_budget)) return setError('That amount doesn’t look right.');
    setError(null);
    setBusy(true);
    const problem = await saveSettings(settings.id, { monthly_budget });
    setBusy(false);
    if (problem) setError(problem);
    else onDone();
  }

  return (
    <FormBody saveLabel="Save budget" onSave={save} saving={busy} error={error}>
      <AmountCard
        label="For the whole month"
        value={amount}
        onChange={setAmount}
        hint="Leave it empty to use your categories and bills added up."
      />
    </FormBody>
  );
}
