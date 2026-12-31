import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import GlassCard from '../../components/GlassCard';
import { useTheme } from '../../context/ThemeContext';
import { cget } from '../../api/cache';
import client from '../../api/client';
import GlassInput from '../../components/GlassInput';
import PremiumButton from '../../components/PremiumButton';
import DateField from '../../components/DateField';
import { FormSheet, FieldLabel } from '../../components/FormSheet';
import { notify } from '../../utils/notify';
import { deleteWithUndo } from '../../utils/deleteUndo';
import { ScreenHeader, ScreenSkeleton, StatTile, Tap, EmptyState, SectionTitle, IconButton, RowIcon } from '../../components/ui';

const inr = (n: any) => { const v = Number(n || 0); return (v < 0 ? '-₹' : '₹') + Math.abs(v).toLocaleString('en-IN'); };
type Tab = 'finance' | 'salaries' | 'mine';
const CATEGORIES = ['Salary', 'Rent', 'Utilities', 'Marketing', 'Software/IT', 'Supplies', 'Other'];
const MONTHS = ['May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March', 'April'];
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);

// Finance, Salaries and My Salary, the same numbers as the website pages (owner/admin see all three, other teachers see their own salary).
export default function MoneyScreen() {
  const { colors } = useTheme();
  const [role, setRole] = useState<string>('');
  const [tab, setTab] = useState<Tab>('finance');
  const [data, setData] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');
  const manager = role === 'owner' || role === 'admin';

  // Add an income or expense (or pay a salary), like the website's Finance and Salaries pages
  const [show, setShow] = useState(false);
  const [kind, setKind] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');
  const [category, setCategory] = useState('Salary');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [desc, setDesc] = useState('');
  const [staff, setStaff] = useState('');
  const [month, setMonth] = useState('');
  const [saving, setSaving] = useState(false);
  const isSalary = kind === 'EXPENSE' && category === 'Salary';
  const people: any[] = data.finance?.teachers || data.salaries?.teachers || [];

  const load = async (t: Tab, r = role) => {
    try {
      setErr('');
      const path = t === 'finance' ? '/staff/finance' : t === 'salaries' ? '/staff/salaries' : '/staff/my-salary';
      const res = await cget(path);
      setData((d: any) => ({ ...d, [t]: res.data }));
    } catch (e: any) { setErr(e?.response?.data?.error || e?.message || 'Could not load this.'); }
    finally { setLoading(false); setRefreshing(false); }
  };
  useEffect(() => {
    (async () => {
      try { const me = await cget('/staff/me'); const r = me.data?.role || ''; setRole(r); const first: Tab = r === 'owner' || r === 'admin' ? 'finance' : 'mine'; setTab(first); load(first, r); }
      catch (e: any) { setErr(e?.response?.data?.error || e?.message || 'Could not load this.'); setLoading(false); }
    })();
  }, []);
  const openForm = (salary: boolean) => { setKind('EXPENSE'); setCategory(salary ? 'Salary' : 'Rent'); setAmount(''); setDate(today()); setDesc(''); setStaff(''); setMonth(''); setShow(true); };
  const save = async () => {
    if (!(Number(amount) > 0)) { notify('Amount needed', 'Enter the amount in rupees.'); return; }
    if (isSalary && (!staff || !month)) { notify('Salary details', 'Choose the staff member and the month this salary is for.'); return; }
    setSaving(true);
    try {
      await client.post('/staff/finance', { type: kind, category: kind === 'INCOME' ? 'Other' : category, amount: Number(amount), date, description: desc, staffName: isSalary ? staff : undefined, salaryMonth: isSalary ? month : undefined });
      setShow(false);
      notify('Success', isSalary ? 'Salary recorded. A salary slip is emailed to the staff member.' : 'Entry added.');
      setData({}); setLoading(true); load(tab);
    } catch (e: any) { notify('Could not save', e?.response?.data?.message || e?.response?.data?.error || e?.message || 'Something went wrong.'); }
    finally { setSaving(false); }
  };
  const removeTx = (t: any) => {
    const prev = data;
    deleteWithUndo({
      kind: 'entry', name: `${t.description || t.category || t.type} (${inr(t.amount)})`,
      remove: () => setData((d: any) => ({ ...d, finance: { ...d.finance, transactions: (d.finance?.transactions || []).filter((x: any) => x._id !== t._id) } })),
      restore: () => setData(prev),
      commit: () => client.post(`/staff/finance/delete/${t._id}`),
      after: () => { setData({}); setLoading(true); load(tab); },
    });
  };
  const pick = (t: Tab) => { setTab(t); if (!data[t]) { setLoading(true); load(t); } };

  if (loading && !data[tab]) return <ScreenSkeleton />;
  const d = data[tab];
  const tabs: { key: Tab; label: string }[] = manager ? [{ key: 'finance', label: 'Finance' }, { key: 'salaries', label: 'Salaries' }, { key: 'mine', label: 'My salary' }] : [{ key: 'mine', label: 'My salary' }];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(tab); }} />}>
        <ScreenHeader eyebrow={d?.viewingYear ? `Academic year ${d.viewingYear}` : 'Money'} title={manager ? 'Finance' : 'My salary'} accent="" right={manager && tab !== 'mine' ? <IconButton name="add" label={tab === 'salaries' ? 'Pay a salary' : 'Add income or expense'} onPress={() => openForm(tab === 'salaries')} /> : undefined} />
        {tabs.length > 1 && (
          <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 12 }}>
            {tabs.map((t) => (
              <Tap key={t.key} onPress={() => pick(t.key)} label={t.label} style={{ flex: 1, minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: tab === t.key ? colors.p : colors.card, borderWidth: 1, borderColor: tab === t.key ? colors.p : colors.b }}>
                <Text style={{ fontFamily: 'Inter_600SemiBold', color: tab === t.key ? '#fff' : colors.fd }}>{t.label}</Text>
              </Tap>
            ))}
          </View>
        )}
        {err ? <EmptyState icon="cloud-offline-outline" title="Could not load" hint={err} /> : null}

        {d && tab === 'finance' && (
          <>
            <View style={styles.grid}>
              <View style={styles.half}><StatTile label="Fees collected" value={inr(d.studentFeeRevenue)} /></View>
              <View style={styles.half}><StatTile label="Other income" value={inr(d.manualIncome)} /></View>
              <View style={styles.half}><StatTile label="Expenses" value={inr(d.totalExpense)} /></View>
              <View style={styles.half}><StatTile label="Profit" value={inr(d.grossProfit)} /></View>
            </View>
            <SectionTitle title="Month by month" />
            {(d.monthlyBreakdown || []).map((m: any) => (
              <GlassCard key={m.month} style={styles.row}>
                <Text style={[styles.m, { color: colors.fg }]}>{m.month}</Text>
                <Text style={[styles.sub, { color: colors.fdd }]}>In {inr(m.totalIncome)}   Out {inr(m.totalExpense)}</Text>
                <Text style={[styles.net, { color: m.netProfit < 0 ? colors.rt : colors.gt }]}>{inr(m.netProfit)}</Text>
              </GlassCard>
            ))}
            <SectionTitle title="Entries" />
            {(d.transactions || []).length === 0 ? <EmptyState title="No entries yet" hint="Income and expenses recorded on the website show here." /> :
              (d.transactions || []).map((t: any) => (
                <GlassCard key={t._id} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.m, { color: colors.fg }]}>{t.description || t.category || t.type}</Text>
                    <Text style={[styles.sub, { color: colors.fdd }]}>{new Date(t.date || t.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
                  </View>
                  <Text style={[styles.net, { color: String(t.type).toUpperCase() === 'INCOME' ? colors.gt : colors.rt }]}>{String(t.type).toUpperCase() === 'INCOME' ? '+' : '-'}{inr(Math.abs(Number(t.amount) || 0))}</Text>
                  {manager ? <RowIcon name="trash" size={18} color={colors.rt} label={`Delete entry ${t.description || t.category}`} onPress={() => removeTx(t)} /> : null}
                </GlassCard>
              ))}
          </>
        )}

        {d && tab === 'salaries' && (
          <>
            <View style={styles.grid}>
              <View style={styles.half}><StatTile label="Fees collected" value={inr(d.totals?.feeRevenue)} /></View>
              <View style={styles.half}><StatTile label="Salaries paid" value={inr(d.totals?.totalSalary)} /></View>
              <View style={styles.half}><StatTile label="Left over" value={inr(d.totals?.balance)} /></View>
            </View>
            <SectionTitle title="Month by month" />
            {(d.monthlyData || []).map((m: any) => (
              <GlassCard key={m.month} style={styles.row}>
                <Text style={[styles.m, { color: colors.fg }]}>{m.month}</Text>
                <Text style={[styles.sub, { color: colors.fdd }]}>Fees {inr(m.feeRevenue)}   Salaries {inr(m.totalSalary)}</Text>
                <Text style={[styles.net, { color: m.balance < 0 ? colors.rt : colors.gt }]}>{inr(m.balance)}</Text>
              </GlassCard>
            ))}
          </>
        )}

        {d && tab === 'mine' && (
          <>
            <View style={styles.grid}>
              <View style={styles.half}><StatTile label="Total received" value={inr(d.totalPaid)} /></View>
              <View style={styles.half}><StatTile label="Months paid" value={String(d.monthsPaid || 0)} /></View>
            </View>
            <SectionTitle title="Month by month" />
            {(d.monthlyData || []).map((m: any) => (
              <GlassCard key={m.month} style={styles.row}>
                <Text style={[styles.m, { color: colors.fg }]}>{m.month}</Text>
                <Text style={[styles.sub, { color: colors.fdd }]}>{m.paid ? 'Paid' : 'Not paid yet'}</Text>
                <Text style={[styles.net, { color: m.paid ? colors.gt : colors.fdd }]}>{inr(m.salary)}</Text>
              </GlassCard>
            ))}
          </>
        )}
      </ScrollView>

      <FormSheet visible={show} title={tab === 'salaries' || isSalary ? 'Pay a salary' : 'Add entry'} onClose={() => setShow(false)}
        footer={<PremiumButton title={saving ? 'SAVING' : 'SAVE'} onPress={save} loading={saving} />}>
        <FieldLabel>TYPE</FieldLabel>
        <View style={styles.chips}>
          {([['EXPENSE', 'Expense'], ['INCOME', 'Income']] as const).map(([v, l]) => (
            <Tap key={v} onPress={() => setKind(v)} label={l} style={[styles.chip, { backgroundColor: kind === v ? colors.pm : colors.bgc, borderColor: kind === v ? colors.pm : colors.b }]}><Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: kind === v ? '#fff' : colors.fd }}>{l}</Text></Tap>
          ))}
        </View>
        {kind === 'EXPENSE' ? (
          <>
            <FieldLabel>CATEGORY</FieldLabel>
            <View style={styles.chips}>
              {CATEGORIES.map((c) => <Tap key={c} onPress={() => setCategory(c)} label={c} style={[styles.chip, { backgroundColor: category === c ? colors.pm : colors.bgc, borderColor: category === c ? colors.pm : colors.b }]}><Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: category === c ? '#fff' : colors.fd }}>{c}</Text></Tap>)}
            </View>
          </>
        ) : null}
        {isSalary ? (
          <>
            <FieldLabel required>STAFF MEMBER</FieldLabel>
            <View style={styles.chips}>
              {people.length === 0 ? <Text style={{ color: colors.fdd, fontFamily: 'Inter_500Medium' }}>No staff to pay yet.</Text> : null}
              {people.map((p: any) => <Tap key={p.teacherId || p.teacherName} onPress={() => setStaff(p.teacherName)} label={p.teacherName} style={[styles.chip, { backgroundColor: staff === p.teacherName ? colors.pm : colors.bgc, borderColor: staff === p.teacherName ? colors.pm : colors.b }]}><Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: staff === p.teacherName ? '#fff' : colors.fd }}>{p.teacherName}</Text></Tap>)}
            </View>
            <FieldLabel required>SALARY FOR MONTH</FieldLabel>
            <View style={styles.chips}>
              {MONTHS.map((m) => <Tap key={m} onPress={() => setMonth(m)} label={m} style={[styles.chip, { minWidth: 72, backgroundColor: month === m ? colors.pm : colors.bgc, borderColor: month === m ? colors.pm : colors.b }]}><Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: month === m ? '#fff' : colors.fd }}>{m}</Text></Tap>)}
            </View>
          </>
        ) : null}
        <FieldLabel required>AMOUNT (₹)</FieldLabel>
        <GlassInput value={amount} onChangeText={(v: string) => setAmount(v.replace(/[^\d]/g, ''))} keyboardType="number-pad" placeholder="5000" />
        <FieldLabel required>DATE</FieldLabel>
        <DateField label="Date" value={date} onChange={setDate} placeholder="Pick the date" />
        <FieldLabel>NOTE (Optional)</FieldLabel>
        <GlassInput value={desc} onChangeText={setDesc} placeholder={isSalary ? 'Optional' : 'e.g. Electricity bill'} maxLength={200} />
      </FormSheet>
    </View>
  );
}
const styles = StyleSheet.create({
  half: { width: '48%', flexGrow: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 8, padding: 14, borderRadius: 14 },
  m: { fontFamily: 'Inter_600SemiBold', fontSize: 14, minWidth: 74, flexShrink: 1 },
  sub: { fontFamily: 'Inter_400Regular', fontSize: 12, flex: 1 },
  net: { fontFamily: 'Inter_700Bold', fontSize: 14, flexShrink: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
