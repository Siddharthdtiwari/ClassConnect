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
  const [saving, setSaving] = useState(false);
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string | null>(null);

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
    setShowModal(true);
  };

  const recordPayment = async () => {
    if (!feeMonth || !feeAmount || !feeYear) {
      notify('Error', 'Please fill in all fields.');
      return;
    }

    setSaving(true);
    try {
      // The server records the fee against the student's own batch.
      await client.post('/teacher/fees', {
        studentId: selectedStudent._id,
        amount: Number(feeAmount),
        month: feeMonth,
        year: Number(feeYear),
        method: feeMethod,
        datePaid: new Date().toISOString(),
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
      const res = await client.get(`/teacher/defaulters/fees?month=${defaultersMonth}&year=${new Date().getFullYear()}`);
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

  const downloadPDF = (endpoint: string, filename: string) => {
    notify(
      'Web Feature Only',
      'Heavy PDF downloads are optimized for the web dashboard. Redirecting to web...',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Web', onPress: () => openSafeUrl('https://tuitionhub.vercel.app/login') }
      ]
    );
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
        await client.post('/student/fees/verify-payment', {
          razorpay_order_id: msg.data.razorpay_order_id,
          razorpay_payment_id: msg.data.razorpay_payment_id,
          razorpay_signature: msg.data.razorpay_signature,
          amount: amountRupees,
        });
        notify('Payment successful', 'Your fee payment has been verified and recorded.');
        setRefreshing(true);
        fetchFees();
      } catch (err: any) {
        notify('Verification failed', err.response?.data?.error || 'Payment was made but could not be verified. Contact your teacher.');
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
    `₹${Number(rec.amount).toLocaleString('en-IN')} paid by ${ledger.studentName} for ${m} will be removed from the ledger and the totals. This cannot be undone.`,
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
        {feeList.tools}
        {feeList.none}
        {feeList.rows.map((student: any, index: number) => (
          <GlassCard key={index} style={styles.teacherRow}>
            <Tap onPress={() => openLedger(student)} label={`Open fee ledger for ${student.studentName}`} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
              <Text style={[styles.teacherName, { color: colors.fg }]}>{student.studentName}</Text>
              <Text style={[styles.teacherMeta, { color: colors.fdd }]}>{student.studentId} • {student.standard} • tap for ledger</Text>
            </Tap>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.paidText, { color: colors.gt }]}>Paid: ₹{Number(student.totalPaid || 0).toLocaleString('en-IN')}</Text>
              <Text style={[styles.balanceText, { color: student.balance > 0 ? colors.rt : colors.gt }]}>
                {student.balance > 0 ? `Due: ₹${Number(student.balance).toLocaleString('en-IN')}` : 'Clear'}
              </Text>
            </View>
            {student.balance > 0 && (
              <TouchableOpacity accessibilityRole="button" style={styles.addPayBtn} onPress={() => openPaymentModal(student)}>
                <Ionicons name="add-circle" size={28} color={colors.pm} />
              </TouchableOpacity>
            )}
          </GlassCard>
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
          <GlassCard style={styles.modalContent} intensity={isDark ? 50 : 30}>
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

            <Text style={[styles.fieldLabel, { color: colors.fdd }]}>YEAR</Text>
            <GlassInput value={feeYear} onChangeText={setFeeYear} keyboardType="number-pad" />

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

            <PremiumButton
              title="RECORD PAYMENT"
              onPress={recordPayment}
              loading={saving}
              style={{ marginTop: 8 }}
            />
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
