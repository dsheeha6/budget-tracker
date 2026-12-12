import { useState } from 'react';
import { Keyboard, Text } from 'react-native';

import {
  AmountCard,
  FormBody,
  FormLoading,
  FormScreen,
  LoadFailed,
  SelectField,
  useClose,
  useLoad,
} from '@/components/form';
import { monthlyIncome, PAY_FREQUENCIES } from '@/lib/income';
import { money, parseMoney } from '@/lib/money';
import { getSettings, saveSettings, type Settings } from '@/lib/profile';
import { fonts, usePalette } from '@/lib/theme';

/** Your paycheck. An empty take-home turns the income card on Home off. */
export default function Pay() {
  const close = useClose();
  const { data, failed, reload } = useLoad(getSettings);
  return (
    <FormScreen title="Your paycheck">
      {failed ? <LoadFailed onRetry={reload} /> : data ? <Form settings={data} onDone={close} /> : <FormLoading />}
    </FormScreen>
  );
}

const startText = (amount: number | null) => (amount ? Number(amount).toFixed(2) : '');

function Form({ settings, onDone }: { settings: Settings; onDone: () => void }) {
  const p = usePalette();
  const [pay, setPay] = useState(startText(settings.pay_amount));
  const [frequency, setFrequency] = useState(settings.pay_frequency);
  const [retirement, setRetirement] = useState(startText(settings.retirement_per_paycheck));
  const [tax, setTax] = useState(startText(settings.tax_per_paycheck));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fields = {
    pay_amount: pay === '' ? null : parseMoney(pay),
    pay_frequency: frequency,
    retirement_per_paycheck: retirement === '' ? 0 : parseMoney(retirement),
    tax_per_paycheck: tax === '' ? 0 : parseMoney(tax),
  };
  const month = fields.pay_amount ? monthlyIncome(fields) : null;

  async function save() {
    if (busy) return;
    Keyboard.dismiss();
    const amounts = [fields.pay_amount ?? 0, fields.retirement_per_paycheck, fields.tax_per_paycheck];
    if (amounts.some(Number.isNaN)) return setError('One of those amounts doesn’t look right.');
    setError(null);
    setBusy(true);
    const problem = await saveSettings(settings.id, fields);
    setBusy(false);
    if (problem) setError(problem);
    else onDone();
  }

  return (
    <FormBody saveLabel="Save paycheck" onSave={save} saving={busy} error={error}>
      <AmountCard
        label="Take-home per paycheck"
        value={pay}
        onChange={setPay}
        hint={
          month
            ? `${month.isAverage ? 'About ' : ''}${money(month.takeHome)} a month`
            : 'What lands in your bank. Leave it empty to hide income on Home.'
        }
      />
      <SelectField
        label="Paid"
        value={frequency}
        options={PAY_FREQUENCIES}
        onChange={(value) => setFrequency(value as Settings['pay_frequency'])}
      />
      <AmountCard label="Roth / 401k per paycheck" value={retirement} onChange={setRetirement} />
      <AmountCard label="Taxes per paycheck" value={tax} onChange={setTax} />
      <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 19, color: p.inkSoft }}>
        Roth and taxes come out before take-home. They’re shown for reference, not counted as spending.
      </Text>
    </FormBody>
  );
}
