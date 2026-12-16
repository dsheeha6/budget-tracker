import { useLocalSearchParams, useRouter } from 'expo-router';

import { Afford } from '@/components/Afford';
import { FormLoading, FormMessage, FormScreen, LoadFailed, useLoad } from '@/components/form';
import { newId } from '@/lib/id';
import { getAffordData, moveBudget, saveKind, spendCheck, undoMove } from '@/lib/affordData';

type Params = { amount?: string; category?: string; item?: string };

/** "Can I afford this?" Opened from Add purchase, with what's typed so far filled in. */
export default function AffordScreen() {
  const router = useRouter();
  const { amount = '', category = '', item = '' } = useLocalSearchParams<Params>();
  const { data, failed, reload } = useLoad(getAffordData);

  return (
    <FormScreen title="Can I afford this?">
      {failed ? (
        <LoadFailed onRetry={reload} />
      ) : !data ? (
        <FormLoading after={1000} />
      ) : data.categories.length === 0 ? (
        <FormMessage text="Add a category first." label="+ Category" onPress={() => router.push('/category')} />
      ) : data.now.totalBudget <= 0 ? (
        <FormMessage
          text="Penny needs a budget to check against. Give at least one category an amount first."
          label="Go to Budgets"
          onPress={() => router.dismissTo('/budgets')}
        />
      ) : (
        <Afford
          data={data}
          start={{ amount, categoryId: data.categories.some((c) => c.id === category) ? category : '', item }}
          onCheck={spendCheck}
          onKind={saveKind}
          onMove={moveBudget}
          onUndo={undoMove}
          onLog={(it, checked) =>
            // Back to the form underneath, so there's only ever one purchase to add.
            router.dismissTo({
              pathname: '/purchase',
              params: {
                amount: it.amount,
                category: it.categoryId,
                note: it.item,
                asked: newId(),
                checked: checked ? '1' : '0',
              },
            })
          }
          onGoal={(it, goal) => {
            // Saving up instead of buying, so the purchase form goes too.
            router.dismissAll();
            router.push({ pathname: '/goal-form', params: { target: it.amount, name: it.item, by: goal.by } });
          }}
        />
      )}
    </FormScreen>
  );
}
