import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity, TextInput, Alert, Linking, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { WebView } from 'react-native-webview';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import GlassCard from '../../components/GlassCard';
import PremiumButton from '../../components/PremiumButton';
import GlassInput from '../../components/GlassInput';
import { useTheme } from '../../context/ThemeContext';
import { openSafeUrl } from '../../utils/safeLinking';
import { sortStudentsByBatchAndId } from '../../utils/sortStudents';
import { ScreenHeader, Hero, Pill, IconButton, ActionRow, RowIcon, EmptyState } from '../../components/ui';
import { swrGet } from '../../api/cache';
import { ScreenSkeleton } from '../../components/ui';
import { openDoc } from '../../utils/docs';
import { WEB_URL } from '../../api/client';
import { notify } from '../../utils/notify';
import { Modal } from '../../components/KModal';
import { useListView } from '../../components/ListTools';
import { useStaffRole } from '../../hooks/useStaffRole';
import { FormSheet, FieldLabel } from '../../components/FormSheet';
import { Tap } from '../../components/ui';
import { downloadPdf } from '../../utils/pdfDownload';
import { todayIST } from '../../utils/ist';

export default function FeesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Teacher state
  const [showModal, setShowModal] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [feeMonth, setFeeMonth] = useState('');
  const [feeYear, setFeeYear] = useState(String(new Date().getFullYear()));
  const [feeAmount, setFeeAmount] = useState('');
  const [feeMethod, setFeeMethod] = useState('Cash');
  // The centre's year runs May to April: May-December belong to the year it started in, January-April to the next.
  const yearForMonth = (m: string) => { const n = new Date(); const start = n.getMonth() >= 4 ? n.getFullYear() : n.getFullYear() - 1; return months.indexOf(m) < 8 ? start : start + 1; };
  const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const [feeDate, setFeeDate] = useState(todayIST()); // date the money was received (YYYY-MM-DD)
  const [feeNA, setFeeNA] = useState(false); // record the month as "not applicable" instead of a payment
  const [saving, setSaving] = useState(false);
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string | null>(null);
  const [feeFilter, setFeeFilter] = useState<'all' | 'due' | 'clear'>('all');

  // Defaulters & PDF state
  const [showDefaulters, setShowDefaulters] = useState(false);
  const [defaulters, setDefaulters] = useState<any[]>([]);
  const [defaultersMonth, setDefaultersMonth] = useState('January');
  const [loadingDefaulters, setLoadingDefaulters] = useState(false);
  const [downloading, setDownloading] = useState(false);

  // Student online payment (Razorpay) state
  const [paying, setPaying] = useState(false);
  const [checkout, setCheckout] = useState<null | { orderId: string; keyId: string; amountPaise: number; amountRupees: number }>(null);
  const { colors, isDark } = useTheme();

  const months = ['May','June','July','August','September','October','November','December','January','February','March','April'];

  const fetchFees = async () => {
    try {
      const endpoint = user?.role === 'student' ? '/student/fees' : '/teacher/fees';
      await swrGet(endpoint, (d: any) => { setData(d); setLoading(false); });

      if (user?.role === 'teacher') {
        await swrGet('/teacher/batches', (b: any) => {
        setBatches(b.batches || []);
        if (b.batches?.length > 0 && !selectedBatch) setSelectedBatch(b.batches[0]._id);
      }, 30000);
      }
    } catch (err) {
      console.error('Failed to fetch fees', err);
    } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchFees(); }, []);

  const openPaymentModal = (student: any) => {
    setSelectedStudent(student);
    // Start with the usual amount and the current month, so most payments are one tap.
    const usual = Number(student.monthlyFee) || Number(student.balance) || 0;
    setFeeAmount(usual ? String(Math.min(usual, Number(student.balance) || usual)) : '');
    const thisMonth = new Date().toLocaleString('en-US', { month: 'long' });
    setFeeMonth(months.includes(thisMonth) ? thisMonth : '');
    setFeeYear(String(new Date().getFullYear()));
    setFeeMethod('Cash');
    setFeeDate(todayIST());
    setFeeNA(false); setNaReason('');
    if (!naReasons.length) client.get('/staff/fees').then((r: any) => setNaReasons(r.data?.naReasons || [])).catch(() => {});
    setShowModal(true);
  };

  const recordPayment = async () => {
    if (feeNA) {
      if (!feeMonth) { notify('Error', 'Pick the month.'); return; }
      if (!naReason.trim()) { notify('Reason needed', 'Pick or type why this month is not applicable.'); return; }
      setSaving(true);
      try {
        await client.post('/staff/fees/month-na', { studentId: selectedStudent._id, month: feeMonth, action: 'mark', reason: naReason.trim() });
        notify('Done', `${feeMonth} marked not applicable for ${selectedStudent.studentName}.`);
        setShowModal(false); setRefreshing(true); fetchFees();
      } catch (err: any) {
        notify('Error', err.response?.data?.error || 'Could not mark the month.');
      } finally { setSaving(false); }
      return;
    }
    if (!feeMonth || !feeAmount) {
      notify('Error', 'Please fill in all fields.');
      return;
    }
    const paidOn = /^\d{4}-\d{2}-\d{2}$/.test(feeDate) ? new Date(feeDate + 'T12:00:00') : null;
    if (!paidOn || isNaN(paidOn.getTime()) || paidOn.getTime() > Date.now() + 86400000) {
      notify('Check the date', 'Type the date paid as YYYY-MM-DD (not in the future), or tap Today.');
      return;
    }

    setSaving(true);
    try {
      // The server records the fee against the student's own batch.
      await client.post('/teacher/fees', {
        studentId: selectedStudent._id,
        amount: Number(feeAmount),
        month: feeMonth,
        year: yearForMonth(feeMonth),
        method: feeMethod,
        datePaid: paidOn.toISOString(),
      });
      notify('Success', `Fee recorded for ${selectedStudent.studentName}!`);
      setShowModal(false);
      setRefreshing(true);
      fetchFees();
    } catch (err: any) {
      notify('Error', err.response?.data?.error || 'Failed to record fee.');
    } finally { setSaving(false); }
  };

  const fetchDefaulters = async () => {
    setLoadingDefaulters(true);
    try {
      const res = await client.get(`/teacher/defaulters/fees?month=${defaultersMonth}`);
      setDefaulters(res.data.defaulters || []);
    } catch (err) {
      notify('Error', 'Failed to fetch defaulters');
    } finally {
      setLoadingDefaulters(false);
    }
  };

  useEffect(() => {
    if (showDefaulters) fetchDefaulters();
  }, [defaultersMonth, showDefaulters]);

  const downloadPDF = async (endpoint: string, filename: string) => {
    if (downloading) return;
    setDownloading(true);
    try {
      // The fee sheet is for one month (the month being recorded); the defaulters PDF lists the month picked in the list.
      const sheetMonth = feeMonth || months[(new Date().getMonth() + 8) % 12];
      const params: Record<string, string | number> = endpoint.includes('/sheet/')
        ? { month: sheetMonth, calendarYear: yearForMonth(sheetMonth) }
        : { type: 'month', value: defaultersMonth, title: `FEE DEFAULTERS - ${defaultersMonth.toUpperCase()}` };
      await downloadPdf(endpoint, params, filename);
    } finally { setDownloading(false); }
  };

  // ─── Student online payment (Razorpay checkout inside a WebView) ───
  const startOnlinePayment = async (amountRupees: number) => {
    if (Platform.OS === 'web') {
      notify('Use the web portal', 'Online payment on the web runs at tuitionhub.vercel.app — log in there to pay.');
      return;
    }
    setPaying(true);
    try {
      const res = await client.post('/student/fees/create-order', { amount: amountRupees });
      const order = res.data;
      if (!order?.id || !order?.key_id) throw new Error('Order creation failed');
      setCheckout({ orderId: order.id, keyId: order.key_id, amountPaise: order.amount, amountRupees });
    } catch (err: any) {
      notify('Error', err.response?.data?.error || 'Could not start the payment. Try again.');
    } finally {
      setPaying(false);
    }
  };

  const onCheckoutMessage = async (event: any) => {
    let msg: any = {};
    try { msg = JSON.parse(event.nativeEvent.data); } catch { return; }

    if (msg.type === 'success') {
      const amountRupees = checkout?.amountRupees;
      setCheckout(null);
      try {
        const vr = await client.post('/student/fees/verify-payment', {
          razorpay_order_id: msg.data.razorpay_order_id,
          razorpay_payment_id: msg.data.razorpay_payment_id,
          razorpay_signature: msg.data.razorpay_signature,
          amount: amountRupees,
        });
        // The server answers 202 "pending" when it could not confirm the payment yet: do not say it is recorded, and do not ask them to pay again.
        if (vr.status === 202 || vr.data?.status === 'pending') {
          notify('Payment received', vr.data?.message || 'Your payment was received and is being confirmed. Please do not pay again. Check back in a few minutes.');
        } else {
          notify('Payment successful', 'Your fee payment has been verified and recorded.');
        }
        setRefreshing(true);
        fetchFees();
      } catch (err: any) {
        notify('Verification failed', err.response?.data?.message || err.response?.data?.error || 'Payment was made but could not be verified. Contact your teacher.');
      }
    } else if (msg.type === 'failed') {
      setCheckout(null);
      notify('Payment failed', msg.error?.description || 'The payment did not go through.');
    } else if (msg.type === 'dismiss') {
      setCheckout(null);
    }
  };

  const checkoutHtml = checkout ? `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
</head><body style="background:${isDark ? '#0b0b12' : '#f4f1fa'}">
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script>
  var rzp = new Razorpay({
    key: ${JSON.stringify(checkout.keyId)},
    order_id: ${JSON.stringify(checkout.orderId)},
    amount: ${JSON.stringify(checkout.amountPaise)},
    currency: 'INR',
    name: 'Tuition Hub',
    description: 'Tuition fee payment',
    prefill: { name: ${JSON.stringify(user?.name || '')} },
    theme: { color: '#5d3a9b' },
    handler: function (resp) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'success', data: resp })); },
    modal: { ondismiss: function () { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'dismiss' })); } }
  });
  rzp.on('payment.failed', function (resp) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'failed', error: resp.error })); });
  rzp.open();
</script></body></html>` : '';

  const staff = useStaffRole();

  // Fee ledger for one student: delete a payment, or mark a month "not applicable" (same as the website's fee grid)
  const [ledger, setLedger] = useState<any>(null);
  const [naReasons, setNaReasons] = useState<string[]>([]);
  const [naMonth, setNaMonth] = useState<string | null>(null);
  const [naReason, setNaReason] = useState('');
  const [ledgerBusy, setLedgerBusy] = useState(false);
  const loadLedger = async (studentId: string) => {
    const res = await client.get('/staff/fees');
    setNaReasons(res.data?.naReasons || []);
    const row = (res.data?.report || []).find((x: any) => x.studentId === studentId);
    setLedger(row || null);
  };
  const openLedger = async (student: any) => {
    setLedgerBusy(true); setNaMonth(null); setNaReason('');
    try { await loadLedger(student.studentId); } catch { notify('Could not load', 'Could not load this student\'s fee ledger. Check the internet and try again.'); }
    finally { setLedgerBusy(false); }
  };
  const ledgerCall = async (url: string, body: any, okMsg: string) => {
    setLedgerBusy(true);
    try {
      await client.post(url, body);
      await loadLedger(ledger.studentId); fetchFees(); notify('Done', okMsg);
      return true;
    } catch (e: any) { notify('Could not save', e?.response?.data?.message || e?.response?.data?.error || e?.message || 'Something went wrong.'); return false; }
    finally { setLedgerBusy(false); }
  };
  const deletePayment = (m: string, rec: any) => notify(
    `Delete the ${m} payment?`,
    `₹${Number(rec.amount).toLocaleString('en-IN')} paid by ${ledger.studentName} for ${m} will be removed from the ledger and the totals. This cannot be undone.${rec.method === 'Razorpay' ? '\n\nThis was paid online. After deleting, the student may be able to pay this month again. Refund the payment in Razorpay if it should not stand.' : ''}`,
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete payment', style: 'destructive', onPress: () => ledgerCall(`/staff/fees/delete/${rec.feeId}`, {}, 'Payment deleted.') }]
  );
  const saveNa = () => {
    if (!naReason.trim()) { notify('Reason needed', 'Pick or type why this month is not applicable.'); return; }
    ledgerCall('/staff/fees/month-na', { studentId: ledger._id, month: naMonth, action: 'mark', reason: naReason.trim() }, `${naMonth} marked not applicable.`).then((ok) => { if (ok) setNaMonth(null); });
  };
  const unNa = (m: string) => ledgerCall('/staff/fees/month-na', { studentId: ledger._id, month: m, action: 'unmark' }, `${m} is payable again.`);
  const feeList = useListView(data?.report || [], { text: (s: any) => `${s.studentName} ${s.studentId} ${s.standard || ''}`, name: (s: any) => s.studentName || '' }, ['name'], 'Search students');

  if (loading) return <ScreenSkeleton />;

  // ─── STUDENT VIEW ───
  if (user?.role === 'student') {
    const feesByMonth = data?.feesByMonth || [];
    const totalDue = data?.totalDue || 0;

    return (
      <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.p]} onRefresh={() => { setRefreshing(true); fetchFees(); }} />}>
        <ScreenHeader eyebrow="Your payments" title="Fees" />
        {totalDue > 0 ? (
          <Hero
            label="Total due"
            value={`₹${totalDue.toLocaleString('en-IN')}`}
            detail="Pay online, or at the centre"
            action={{ label: paying ? 'Opening payment...' : 'Pay online now', onPress: () => { if (!paying) startOnlinePayment(totalDue); } }}
            style={{ marginBottom: 14 }}
          />
        ) : (
          <Hero label="Fees" value="All clear" detail="No fees are due right now." style={{ marginBottom: 14 }} />
        )}

        {data?.links?.feeSummary ? (
          <TouchableOpacity accessibilityRole="button" onPress={() => openDoc(`${WEB_URL}${data.links.feeSummary}`, 'Fee summary')} accessibilityLabel="Open fee summary PDF" style={{ marginHorizontal: 16, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.b, backgroundColor: colors.card }}>
            <Ionicons name="document-text-outline" size={20} color={colors.pt} />
            <Text style={{ flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 14, color: colors.fg }}>Fee summary (PDF)</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.fdd} />
          </TouchableOpacity>
        ) : null}

        <GlassCard style={[styles.glassCard, { margin: 16, marginTop: 0 }]}>
          <Text style={[styles.sectionTitle, { color: colors.fg }]}>Fee Payments</Text>
          <View style={styles.divider} />
          {feesByMonth.map((fee: any, index: number) => (
            <View key={index} style={styles.feeRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.feeMonth, { color: colors.fg }]}>{fee.month} {fee.year}</Text>
                {fee.datePaid && <Text style={[styles.feeMeta, { color: colors.fdd }]}>Paid: {new Date(fee.datePaid).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>}
                {fee.status === 'Paid' && fee._id ? (
                  <TouchableOpacity accessibilityRole="button" onPress={() => openDoc(`${WEB_URL}/public/receipt/${fee._id}`, `Receipt ${fee.month} ${fee.year}`)} accessibilityLabel={`View receipt for ${fee.month} ${fee.year}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6, minHeight: 28 }}>
                    <Ionicons name="receipt-outline" size={14} color={colors.pt} />
                    <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 0.8, color: colors.pt, textTransform: 'uppercase' }}>View receipt</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.feeAmount, { color: colors.pm }]}>₹{fee.amount?.toLocaleString('en-IN')}</Text>
                <Pill text={String(fee.status)} tone={fee.status === 'Paid' ? 'ok' : fee.status === 'Due' ? 'due' : 'neutral'} />
                {(fee.status === 'Due' || fee.status === 'Not Yet Due') && Number(fee.amount) > 0 ? (() => {
                  // The centre records months earliest-first, so paying a month also settles the unpaid months before it.
                  const k = feesByMonth.slice(0, index + 1).filter((x: any) => x.status === 'Due' || x.status === 'Not Yet Due').length;
                  const total = k * Number(fee.amount);
                  return (
                    <View style={{ alignItems: 'flex-end', marginTop: 8 }}>
                      <Tap onPress={() => { if (!paying) startOnlinePayment(total); }} label={`Pay ₹${total} now for ${fee.month}`} style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.p, justifyContent: 'center' }}>
                        <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 11, letterSpacing: 0.8, color: '#fff', textTransform: 'uppercase' }}>{paying ? 'Opening...' : `Pay ₹${total.toLocaleString('en-IN')} now`}</Text>
                      </Tap>
                      {k > 1 ? <Text style={{ fontFamily: 'SpaceMono_400Regular', fontSize: 9, color: colors.fdd, marginTop: 4, textTransform: 'uppercase' }}>Covers {k} months, up to {fee.month}</Text> : null}
                    </View>
                  );
                })() : null}
              </View>
            </View>
          ))}
        </GlassCard>
      </ScrollView>

      {/* Razorpay Checkout */}
      <Modal visible={!!checkout} animationType="slide" onRequestClose={() => setCheckout(null)}>
        <View style={{ flex: 1, backgroundColor: isDark ? '#0b0b12' : '#f4f1fa' }}>
          <TouchableOpacity accessibilityRole="button" style={styles.checkoutClose} onPress={() => setCheckout(null)}>
            <Ionicons name="close" size={26} color={isDark ? '#fff' : '#111'} />
          </TouchableOpacity>
          {checkout && (
            <WebView
              originWhitelist={['*']}
              source={{ html: checkoutHtml, baseUrl: 'https://tuitionhub.vercel.app' }}
              onMessage={onCheckoutMessage}
              javaScriptEnabled
              domStorageEnabled
              style={{ flex: 1, backgroundColor: 'transparent' }}
            />
          )}
        </View>
      </Modal>
      </View>
    );
  }

  // ─── TEACHER VIEW — INTERACTIVE FEE COLLECTION ───
  if (!staff.isManager) return (
    <View style={{ flex: 1 }}>
      <ScreenHeader eyebrow="Fee collection" title="Fees" />
      <EmptyState icon="lock-closed-outline" title="Fees are handled by the owner and admins" hint="Your login can take attendance, marks and materials. Ask the owner if you need to see fees." />
    </View>
  );
  const report = data?.report || [];
  const selectedBatchName = batches.find(b => b._id === selectedBatch)?.name;
  // Students grouped under a heading per batch, in class order; the search and sort chips still apply inside each batch.
  const money = (n: number) => '₹' + Number(n || 0).toLocaleString('en-IN');
  const allRows: any[] = feeList.rows;
  const dueCount = allRows.filter((r: any) => Number(r.balance) > 0).length;
  const totalCollected = allRows.reduce((t: number, r: any) => t + Number(r.totalPaid || 0), 0);
  const totalOutstanding = allRows.reduce((t: number, r: any) => t + Math.max(0, Number(r.balance || 0)), 0);
  const visibleRows = allRows.filter((r: any) => feeFilter === 'all' || (feeFilter === 'due' ? Number(r.balance) > 0 : !(Number(r.balance) > 0)));
  const batchTotals: Record<string, { n: number; due: number }> = {};
  visibleRows.forEach((r: any) => { const k = String(r.standard || ''); const t = (batchTotals[k] = batchTotals[k] || { n: 0, due: 0 }); t.n += 1; t.due += Math.max(0, Number(r.balance || 0)); });
  const groupedRows = [...visibleRows].sort((x: any, y: any) => sortStudentsByBatchAndId({ batch: x.standard }, { batch: y.standard }));

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} refreshControl={<RefreshControl refreshing={refreshing} colors={[colors.p]} onRefresh={() => { setRefreshing(true); fetchFees(); }} />}>
        <ScreenHeader
          eyebrow={`${report.length} students`}
          title="Fee Collection"
          right={<View style={{ flexDirection: 'row', gap: 8 }}>
            <IconButton name="warning-outline" label="Fee defaulters" onPress={() => setShowDefaulters(true)} />
            <IconButton name="document-text-outline" label="Download fee sheet" busy={downloading} onPress={() => downloadPDF('/teacher/fees/sheet/pdf', 'FeeSheet.pdf')} />
          </View>}
        />
        <ActionRow items={[{ icon: 'grid-outline', label: 'Bulk entry', onPress: () => router.push('/bulk_fees' as any) }]} />
        <GlassCard style={{ marginHorizontal: 16, marginBottom: 12, padding: 16, borderRadius: 16 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 1.2, color: colors.fdd }}>COLLECTED</Text>
              <Text style={{ fontFamily: 'Unbounded_700Bold', fontSize: 18, color: colors.gt, marginTop: 4 }}>{money(totalCollected)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 1.2, color: colors.fdd }}>STILL TO COLLECT</Text>
              <Text style={{ fontFamily: 'Unbounded_700Bold', fontSize: 18, color: totalOutstanding > 0 ? colors.rt : colors.gt, marginTop: 4 }}>{money(totalOutstanding)}</Text>
            </View>
          </View>
          <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 12, color: colors.fdd, marginTop: 10 }}>{allRows.length - dueCount} of {allRows.length} students fully paid</Text>
        </GlassCard>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 12 }}>
          {([['all', `All (${allRows.length})`], ['due', `Has dues (${dueCount})`], ['clear', `Fully paid (${allRows.length - dueCount})`]] as const).map(([key, label]) => (
            <Tap key={key} onPress={() => setFeeFilter(key)} label={label} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', backgroundColor: feeFilter === key ? colors.pm : (isDark ? 'rgba(255,255,255,0.08)' : '#fff'), borderWidth: 1, borderColor: feeFilter === key ? colors.pm : (isDark ? 'rgba(255,255,255,0.15)' : '#E5E0F0') }}>
              <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: feeFilter === key ? '#fff' : colors.fg }}>{label}</Text>
            </Tap>
          ))}
        </ScrollView>
        {feeList.tools}
        {feeList.none}
        {groupedRows.map((student: any, index: number) => (
          <React.Fragment key={index}>
          {index === 0 || String(groupedRows[index - 1].standard || '') !== String(student.standard || '') ? (
            <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 12, letterSpacing: 1.5, color: colors.pt, marginHorizontal: 20, marginTop: index === 0 ? 0 : 14, marginBottom: 6 }}>{String(student.standard || 'NO BATCH').toUpperCase()}  ·  {batchTotals[String(student.standard || '')]?.n} STUDENTS{batchTotals[String(student.standard || '')]?.due ? `  ·  ${money(batchTotals[String(student.standard || '')].due)} DUE` : '  ·  ALL PAID'}</Text>
          ) : null}
          <GlassCard style={[styles.teacherRow, { flexDirection: 'column', alignItems: 'stretch', gap: 10 }]}>
            <Tap onPress={() => openLedger(student)} label={`Open fee ledger for ${student.studentName}`} style={{ minHeight: 44, justifyContent: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={[styles.teacherName, { color: colors.fg, flex: 1 }]} numberOfLines={2}>{student.studentName}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.fdd} />
              </View>
              <Text style={[styles.teacherMeta, { color: colors.fdd }]}>{student.studentId}</Text>
            </Tap>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 18, flex: 1, flexWrap: 'wrap' }}>
                <View>
                  <Text style={{ fontFamily: 'SpaceMono_400Regular', fontSize: 10, color: colors.fdd }}>PAID</Text>
                  <Text style={[styles.paidText, { color: colors.gt }]}>{money(student.totalPaid)}</Text>
                </View>
                <View>
                  <Text style={{ fontFamily: 'SpaceMono_400Regular', fontSize: 10, color: colors.fdd }}>{student.balance > 0 ? 'DUE' : 'STATUS'}</Text>
                  <Text style={[styles.balanceText, { color: student.balance > 0 ? colors.rt : colors.gt }]}>{student.balance > 0 ? money(student.balance) : 'Fully paid'}</Text>
                </View>
              </View>
              {student.balance > 0 && (
                <Tap onPress={() => openPaymentModal(student)} label={`Add a payment for ${student.studentName}`} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.pm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Ionicons name="add" size={18} color="#fff" />
                  <Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 11, letterSpacing: 0.8, color: '#fff' }}>ADD PAYMENT</Text>
                </Tap>
              )}
            </View>
          </GlassCard>
          </React.Fragment>
        ))}
      </ScrollView>

      {/* Fee ledger: delete a payment / mark a month N/A */}
      <FormSheet visible={!!ledger} title={ledger ? `${ledger.studentName} — fee ledger` : 'Fee ledger'} onClose={() => { setLedger(null); setNaMonth(null); }}
        footer={<PremiumButton title="CLOSE" onPress={() => { setLedger(null); setNaMonth(null); }} />}>
        {ledger ? months.map((m) => {
          const rec = ledger.records?.[m] || { status: 'Unpaid' };
          return (
            <View key={m} style={{ paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.b }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 14, color: colors.fg }}>{m}</Text>
                  {rec.status === 'Paid' ? <Text style={{ fontFamily: 'SpaceMono_400Regular', fontSize: 11, color: colors.fdd }}>₹{Number(rec.amount).toLocaleString('en-IN')} · {rec.method || ''} · {rec.datePaid ? new Date(rec.datePaid).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}</Text> : null}
                  {rec.status === 'NA' ? <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 12, color: colors.fdd }}>Not applicable{rec.reason ? ` — ${rec.reason}` : ''}</Text> : null}
                  {rec.status === 'Unpaid' ? <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 12, color: colors.fdd }}>Not paid</Text> : null}
                </View>
                {rec.status === 'Paid' && rec.feeId ? <RowIcon name="trash-outline" color={colors.rt} label={`Delete the ${m} payment`} onPress={() => deletePayment(m, rec)} /> : null}
                {rec.status === 'Unpaid' ? <Tap onPress={() => { setNaMonth(naMonth === m ? null : m); setNaReason(''); }} label={`Mark ${m} not applicable`} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}><Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 11, color: colors.pt }}>MARK N/A</Text></Tap> : null}
                {rec.status === 'NA' ? <Tap onPress={() => unNa(m)} label={`Make ${m} payable again`} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}><Text style={{ fontFamily: 'SpaceMono_700Bold', fontSize: 11, color: colors.pt }}>UNDO N/A</Text></Tap> : null}
              </View>
              {naMonth === m ? (
                <View style={{ paddingBottom: 6 }}>
                  <FieldLabel required>REASON</FieldLabel>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                    {naReasons.map((x) => (
                      <TouchableOpacity key={x} accessibilityRole="button" onPress={() => setNaReason(x)} style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: naReason === x ? colors.pm : colors.b, backgroundColor: naReason === x ? colors.pm : colors.bgc, justifyContent: 'center' }}>
                        <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: naReason === x ? '#fff' : colors.fg }}>{x}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <GlassInput value={naReason} onChangeText={(t: string) => setNaReason(t.slice(0, 120))} placeholder="Or type a reason" />
                  <PremiumButton title={`MARK ${m.toUpperCase()} AS N/A`} onPress={saveNa} loading={ledgerBusy} style={{ marginTop: 8 }} />
                </View>
              ) : null}
            </View>
          );
        }) : <ActivityIndicator color={colors.p} style={{ margin: 24 }} />}
      </FormSheet>

      {/* Payment Modal */}
      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <View style={styles.modalOverlay}>
          <GlassCard style={[styles.modalContent, { maxHeight: '92%' }]} intensity={isDark ? 50 : 30}>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.fg }]}>Record Payment</Text>
              <RowIcon name="close" size={24} color={colors.fdd} label="Close" onPress={() => setShowModal(false)} />
            </View>

            <Text style={[styles.modalStudentName, { color: colors.pm }]}>{selectedStudent?.studentName}</Text>
            <Text style={[styles.modalStudentId, { color: colors.fdd }]}>{selectedStudent?.studentId}</Text>

            <Text style={[styles.fieldLabel, { color: colors.fdd }]}>MONTH</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
              {months.map(m => (
                <TouchableOpacity accessibilityRole="button" key={m} onPress={() => setFeeMonth(m)}
                  style={[styles.monthPill, { backgroundColor: colors.bgc, borderColor: colors.b }, feeMonth === m && { backgroundColor: colors.pm, borderColor: colors.pm }]}>
                  <Text style={[styles.monthPillText, { color: colors.fdd }, feeMonth === m && { color: '#fff' }]}>{m.slice(0, 3)}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {!feeNA ? (<View>
            <Text style={[styles.fieldLabel, { color: colors.fdd }]}>DATE PAID</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
              {[['Today', 0], ['Yesterday', 1]].map(([label, back]: any) => {
                const d = new Date(); d.setDate(d.getDate() - back); const v = isoDay(d);
                return (
                  <TouchableOpacity key={label} accessibilityRole="button" onPress={() => setFeeDate(v)}
                    style={[styles.methodPill, { backgroundColor: colors.bgc, borderColor: colors.b }, feeDate === v && { backgroundColor: colors.pm, borderColor: colors.pm }]}>
                    <Text style={[styles.methodPillText, { color: colors.fdd }, feeDate === v && { color: '#fff' }]}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <GlassInput value={feeDate} onChangeText={setFeeDate} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" />
            </View>) : null}

            <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: feeNA }} onPress={() => setFeeNA(!feeNA)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, marginBottom: 12 }}>
              <Ionicons name={feeNA ? 'checkbox' : 'square-outline'} size={24} color={colors.pm} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 14, color: colors.fg }}>Mark as N/A instead</Text>
                <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 11, color: colors.fdd }}>Student was not enrolled this month, so no fee is owed.</Text>
              </View>
            </TouchableOpacity>

            {feeNA ? (
              <View style={{ marginBottom: 12 }}>
                <Text style={[styles.fieldLabel, { color: colors.fdd }]}>REASON</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  {naReasons.map((x) => (
                    <TouchableOpacity key={x} accessibilityRole="button" onPress={() => setNaReason(x)} style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: naReason === x ? colors.pm : colors.b, backgroundColor: naReason === x ? colors.pm : colors.bgc, justifyContent: 'center' }}>
                      <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13, color: naReason === x ? '#fff' : colors.fg }}>{x}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <GlassInput value={naReason} onChangeText={(t: string) => setNaReason(t.slice(0, 120))} placeholder="Or type a reason" />
              </View>
            ) : (<>
            <Text style={[styles.fieldLabel, { color: colors.fdd }]}>AMOUNT (₹)</Text>
            <GlassInput value={feeAmount} onChangeText={setFeeAmount} keyboardType="number-pad" placeholder="Enter amount" />


            <Text style={[styles.fieldLabel, { color: colors.fdd }]}>PAYMENT METHOD</Text>
            <View style={styles.methodRow}>
              {['Cash', 'UPI', 'Razorpay'].map(m => (
                <TouchableOpacity accessibilityRole="button" key={m} onPress={() => setFeeMethod(m)}
                  style={[styles.methodPill, { backgroundColor: colors.bgc, borderColor: colors.b }, feeMethod === m && { backgroundColor: colors.pm, borderColor: colors.pm }]}>
                  <Text style={[styles.methodPillText, { color: colors.fdd }, feeMethod === m && { color: '#fff' }]}>{m}</Text>
                </TouchableOpacity>
              ))}
            </View>
            </>)}

            <PremiumButton
              title={feeNA ? 'MARK AS N/A' : 'RECORD PAYMENT'}
              onPress={recordPayment}
              loading={saving}
              style={{ marginTop: 8 }}
            />
            </ScrollView>
          </GlassCard>
        </View>
      </Modal>

      {/* Defaulters Modal */}
      <Modal visible={showDefaulters} transparent animationType="slide" onRequestClose={() => setShowDefaulters(false)}>
        <View style={styles.modalOverlay}>
          <GlassCard style={[styles.modalContent, { maxHeight: '95%', height: '85%' }]} intensity={isDark ? 50 : 30}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="warning" size={22} color={colors.rt} style={{ marginRight: 8 }} />
                <Text style={[styles.modalTitle, { color: colors.fg }]}>Fee Defaulters</Text>
              </View>
              <RowIcon name="close" size={24} color={colors.fdd} label="Close" onPress={() => setShowDefaulters(false)} />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16, flexGrow: 0, minHeight: 45 }}>
              {months.map(m => (
                <TouchableOpacity accessibilityRole="button" key={m} onPress={() => setDefaultersMonth(m)}
                  style={[styles.monthPill, { backgroundColor: colors.bgc, borderColor: colors.b }, defaultersMonth === m && { backgroundColor: colors.pm, borderColor: colors.pm }]}>
                  <Text style={[styles.monthPillText, { color: colors.fdd }, defaultersMonth === m && { color: '#fff' }]}>{m.slice(0, 3)}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={{ flex: 1, backgroundColor: isDark ? colors.bg2 : '#ffffff', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.b }}>
              {loadingDefaulters ? (
                <View style={[styles.center, { backgroundColor: 'transparent' }]}><ActivityIndicator color={colors.p} /></View>
              ) : defaulters.length === 0 ? (
                <View style={[styles.center, { backgroundColor: 'transparent' }]}><Text style={{ color: colors.fdd }}>No defaulters found for {defaultersMonth}.</Text></View>
              ) : (
                <ScrollView>
                  {defaulters.map((student: any, index: number) => (
                    <View key={index} style={[styles.feeRow, { borderBottomColor: colors.b }]}>
                      <View style={{ flex: 1, padding: 16 }}>
                        <Text style={[styles.teacherName, { color: colors.fg }]}>{student.studentName}</Text>
                        <Text style={[styles.teacherMeta, { color: colors.fdd }]}>{student.studentId} • {student.mobileNo}</Text>
                      </View>
                      <View style={{ paddingRight: 8 }}>
                        <Text style={[styles.balanceText, { color: colors.rt }]}>{student.balance ? `₹${Number(student.balance).toLocaleString('en-IN')}` : 'Unpaid'}</Text>
                      </View>
                      {student.mobileNo ? (
                        <RowIcon name="logo-whatsapp" size={22} color="#16a34a" label={`Send a fee reminder to ${student.studentName} on WhatsApp`} onPress={() => {
                          const months = Array.isArray(student.unpaidMonths) && student.unpaidMonths.length ? student.unpaidMonths.join(', ') : defaultersMonth;
                          const link = student.id && student.sig ? `\n\nYou can view and download your full fee summary here:\n${WEB_URL}/public/fee-summary/${student.id}/${student.sig}` : '';
                          const msg = `Hi ${student.studentName},\n\nThis is a gentle reminder that your fees for ${months} are currently pending.${student.balance ? `\n\nTotal Due: ₹${student.balance}` : ''}${link}\n\nPlease arrange for payment at your earliest convenience.\n\nThanks!`;
                          Linking.openURL(`https://wa.me/91${String(student.mobileNo).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(msg)}`).catch(() => {});
                        }} />
                      ) : null}
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>

            <TouchableOpacity accessibilityRole="button" onPress={() => downloadPDF('/teacher/fees/defaulters/pdf', 'FeeDefaulters.pdf')} disabled={downloading} activeOpacity={0.85}>
              <LinearGradient colors={[colors.rt, '#b91c1c']} style={[styles.modalSaveBtn, { marginTop: 16 }]}>
                {downloading ? <ActivityIndicator color="#fff" /> : (
                  <Text style={styles.modalSaveBtnText}>DOWNLOAD DEFAULTERS PDF</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </GlassCard>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  glassCard: { padding: 20 },
  sectionTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 16 },
  divider: { height: 1, backgroundColor: 'rgba(12,12,12,0.07)', marginVertical: 12 },
  dueCard: { margin: 16, padding: 24, borderRadius: 20, alignItems: 'center' },
  dueLabel: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, color: '#FCA5A5', letterSpacing: 2 },
  dueAmount: { fontFamily: 'Unbounded_900Black', fontSize: 32, color: '#fff', marginTop: 8 },
  clearCard: { borderWidth: 1, borderColor: 'rgba(5,150,105,0.30)', margin: 16, padding: 24, borderRadius: 20, alignItems: 'center' },
  payOnlineBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 24, marginTop: 16 },
  payOnlineBtnText: { fontFamily: 'Unbounded_700Bold', fontSize: 12, color: '#dc2626', letterSpacing: 1 },
  checkoutClose: { position: 'absolute', top: 54, right: 20, zIndex: 10, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(128,128,128,0.25)', justifyContent: 'center', alignItems: 'center' },
  clearText: { fontFamily: 'Unbounded_700Bold', fontSize: 14, marginTop: 12 },
  feeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(12,12,12,0.05)' },
  feeMonth: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  feeMeta: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, marginTop: 3 },
  feeAmount: { fontFamily: 'Unbounded_700Bold', fontSize: 14 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, marginTop: 4 },
  statusPillText: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 1 },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
  legendText: { fontFamily: 'Inter_500Medium', fontSize: 12 },

  // Teacher UI
  teacherBar: { flexDirection: 'row', padding: 16, paddingTop: 60, alignItems: 'center' },
  teacherBarTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 13, color: '#fff' },
  teacherBarSub: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, color: 'rgba(255,255,255,0.70)', marginTop: 2 },
  modeBtn: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, alignItems: 'center', gap: 6 },
  modeBtnText: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, color: '#fff', letterSpacing: 1 },
  teacherBanner: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center' },
  teacherBannerTitle: { fontFamily: 'Unbounded_900Black', fontSize: 22, },
  teacherBannerSub: { fontFamily: 'SpaceMono_400Regular', fontSize: 10, marginTop: 4, letterSpacing: 1.2, textTransform: 'uppercase' },
  iconBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  teacherRow: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 8, padding: 14, borderRadius: 14, alignItems: 'center' },
  teacherName: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  teacherMeta: { fontFamily: 'SpaceMono_400Regular', fontSize: 11, marginTop: 2 },
  paidText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12 },
  balanceText: { fontFamily: 'SpaceMono_700Bold', fontSize: 12, marginTop: 2 },
  addPayBtn: { marginLeft: 10 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.50)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontFamily: 'Unbounded_700Bold', fontSize: 18 },
  modalStudentName: { fontFamily: 'Inter_600SemiBold', fontSize: 16 },
  modalStudentId: { fontFamily: 'SpaceMono_400Regular', fontSize: 12, marginTop: 2, marginBottom: 20 },
  fieldLabel: { fontFamily: 'SpaceMono_700Bold', fontSize: 10, letterSpacing: 2, marginBottom: 8, marginLeft: 2 },
  monthPill: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, marginRight: 6 },
  monthPillText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12 },
  methodRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  methodPill: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  methodPillText: { fontFamily: 'SpaceMono_400Regular', fontSize: 12 },
  modalSaveBtn: { borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  modalSaveBtnText: { fontFamily: 'Unbounded_700Bold', fontSize: 13, color: '#fff', letterSpacing: 1 },
});
