import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  FadeIn,
  FadeInUp,
  LinearTransition,
  ReduceMotion,
} from 'react-native-reanimated';

import { api, setUnauthorizedHandler } from '@/lib/api';

type Role = 'survey_head' | 'enumerator';
type User = { id: number; name: string; username: string; role: Role };
type Site = { id: number; name: string; location_description: string | null };
type Session = {
  id: number;
  site_id: number;
  enumerator_id: number;
  session_date: string;
  start_hour: number;
  status: 'assigned' | 'submitted';
  site_name: string;
  enumerator_name: string;
};
type Count = { id: number; session_id: number; vehicle_type: VehicleType; quantity: number };
type PageResponse<T> = { data: T[]; total: number };
type VehicleType = keyof typeof VEHICLES;
type Page = 'overview' | 'sites' | 'sessions' | 'results' | 'mine' | 'counts';
type OverviewRange = 'all' | '7' | '30' | '90';
type Option = { label: string; value: string };
type SiteForm = { id?: number; name: string; location_description: string };
type SessionForm = {
  id?: number;
  site_id: string;
  enumerator_id: string;
  session_date: string;
  start_hour: string;
};
type SiteResult = {
  id: number;
  name: string;
  total_vehicles: number;
  peak_hour: number | null;
  peak_hour_total: number;
  hour_totals: Record<string, number>;
  vehicle_totals: Record<VehicleType, number>;
  vehicle_share_percent: Record<VehicleType, number>;
};
type OverviewData = {
  siteCount: number;
  sessionCount: number;
  submittedCount: number;
  recent: Session[];
  sites: SiteResult[];
};

const PER_PAGE = 20;
const OVERVIEW_RANGES: { value: OverviewRange; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
];
const VEHICLES = {
  tricycle: { label: 'Tricycles', icon: '🛺' },
  jeepney: { label: 'Jeepneys', icon: '🚌' },
  car: { label: 'Cars', icon: '🚗' },
  truck: { label: 'Trucks', icon: '🚚' },
  motorcycle: { label: 'Motorcycles', icon: '🏍️' },
} as const;
const VEHICLE_TYPES = Object.keys(VEHICLES) as VehicleType[];
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const enterFromBelow = FadeInUp.duration(260).reduceMotion(ReduceMotion.System);
const fadeIn = FadeIn.duration(320).reduceMotion(ReduceMotion.System);
const smoothLayout = LinearTransition.duration(180).reduceMotion(ReduceMotion.System);

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function overviewRangeParams(range: OverviewRange): Record<string, string> {
  if (range === 'all') return {};
  const to = new Date();
  const from = new Date(to.getFullYear(), to.getMonth(), to.getDate() - Number(range) + 1);
  return { from_date: dateKey(from), to_date: dateKey(to) };
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function formatHour(hour: number) {
  const normalized = ((hour % 24) + 24) % 24;
  const displayHour = normalized % 12 || 12;
  return `${displayHour}:00 ${normalized < 12 ? 'AM' : 'PM'}`;
}

function hourRange(hour: number) {
  return `${formatHour(hour)} – ${formatHour(hour + 1)}`;
}

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
}

function Button({
  children,
  onPress,
  variant = 'primary',
  disabled = false,
  fullWidth = false,
}: {
  children: ReactNode;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'quiet' | 'header';
  disabled?: boolean;
  fullWidth?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles[`button_${variant}`],
        fullWidth && styles.buttonFullWidth,
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
      ]}>
      <Text style={[
        styles.buttonText,
        variant === 'secondary' && styles.buttonSecondaryText,
        variant === 'danger' && styles.buttonDangerText,
        variant === 'quiet' && styles.buttonQuietText,
        variant === 'header' && styles.buttonHeaderText,
      ]}>
        {children}
      </Text>
    </Pressable>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  secureTextEntry,
  maxLength,
  multiline = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'number-pad';
  secureTextEntry?: boolean;
  maxLength?: number;
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={label === 'Username' || label === 'Password' ? 'none' : 'sentences'}
        keyboardType={keyboardType}
        maxLength={maxLength}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.muted}
        secureTextEntry={secureTextEntry}
        style={[styles.input, multiline && styles.multilineInput]}
        value={value}
      />
    </View>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Choose…',
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={styles.input}>
        <Text style={selected ? styles.inputText : styles.placeholderText}>
          {selected?.label || placeholder}
        </Text>
        <Text style={styles.selectChevron}>⌄</Text>
      </Pressable>
      <Modal animationType="slide" onRequestClose={() => setOpen(false)} transparent visible={open}>
        <View style={styles.modalScrim}>
          <View style={styles.modalPanel}>
            <Text style={styles.modalTitle}>{label}</Text>
            <ScrollView>
              {options.map((option) => (
                <Pressable
                  accessibilityRole="button"
                  key={option.value}
                  onPress={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  style={styles.optionRow}>
                  <Text style={[styles.optionText, option.value === value && styles.optionSelected]}>
                    {option.label}
                  </Text>
                  {option.value === value && <Text style={styles.optionSelected}>✓</Text>}
                </Pressable>
              ))}
              {options.length === 0 && <Text style={styles.muted}>No options available.</Text>}
            </ScrollView>
            <Button onPress={() => setOpen(false)} variant="secondary">Cancel</Button>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return message ? (
    <View accessibilityRole="alert" style={styles.errorBanner}>
      <Text style={styles.errorText}>⚠ {message}</Text>
    </View>
  ) : null;
}

function Card({ children, style }: { children: ReactNode; style?: object }) {
  return (
    <Animated.View entering={enterFromBelow} layout={smoothLayout} style={[styles.card, style]}>
      {children}
    </Animated.View>
  );
}

function StatusBadge({ status }: { status: Session['status'] }) {
  const submitted = status === 'submitted';
  return (
    <Text style={[styles.badge, submitted ? styles.badgeSubmitted : styles.badgeAssigned]}>
      {submitted ? 'Submitted' : 'Assigned'}
    </Text>
  );
}

function Pagination({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
}) {
  if (total <= PER_PAGE) return null;
  return (
    <View style={styles.pagination}>
      <Button disabled={page === 1} onPress={() => onPage(page - 1)} variant="secondary">Prev</Button>
      <Text style={styles.muted}>Page {page} of {Math.ceil(total / PER_PAGE)}</Text>
      <Button disabled={page >= Math.ceil(total / PER_PAGE)} onPress={() => onPage(page + 1)} variant="secondary">Next</Button>
    </View>
  );
}

function PageTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.toolbar}>
      <View style={styles.pageTitle}>
        <Text style={styles.heading}>{title}</Text>
        {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

function Loading() {
  return <ActivityIndicator color={COLORS.navy} size="large" style={styles.loading} />;
}

function BrandMark({ onDark = false }: { onDark?: boolean }) {
  return (
    <View style={[styles.brandMark, onDark && styles.brandMarkDark]}>
      <View style={[styles.brandLine, styles.brandLineShort]} />
      <View style={[styles.brandLine, styles.brandLineLong]} />
      <View style={[styles.brandLine, styles.brandLineShort, onDark && styles.brandLineLight]} />
    </View>
  );
}

function LoginScreen({
  initialError,
  onLogin,
}: {
  initialError: string;
  onLogin: (username: string, password: string) => Promise<void>;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError('');
    try {
      await onLogin(username.trim(), password);
    } catch (loginError) {
      setError(errorMessage(loginError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.loginContainer}>
        <ScrollView contentContainerStyle={styles.loginContent} keyboardShouldPersistTaps="handled">
          <Animated.View entering={enterFromBelow} style={styles.loginCard}>
            <View style={styles.loginIntro}>
              <View style={styles.loginBrand}>
                <BrandMark onDark />
                <Text style={styles.loginBrandText}>BilangSasakyan</Text>
              </View>
              <View style={styles.loginMessage}>
                <Text style={styles.loginEyebrow}>BAGONG TANAW PLANNING OFFICE</Text>
                <Text style={styles.loginTitle}>Every journey{'\n'}starts with insight.</Text>
                <Text style={styles.loginDescription}>
                  A thoughtful way to gather the traffic data that helps our communities move forward.
                </Text>
              </View>
              <View style={styles.loginFooter}>
                <View style={styles.loginFooterLine} />
                <Text style={styles.loginFooterText}>Traffic Count Survey</Text>
              </View>
            </View>
            <View style={styles.loginFormContent}>
              <Text style={styles.loginFormEyebrow}>WELCOME BACK</Text>
              <Text style={styles.loginHeading}>Sign in to your account</Text>
              <Text style={styles.loginSubtitle}>
                Enter your credentials to continue to the survey workspace.
              </Text>
              <ErrorBanner message={error || initialError} />
              <Field label="Username" onChangeText={setUsername} value={username} placeholder="Your username" />
              <Field label="Password" onChangeText={setPassword} value={password} placeholder="Your password" secureTextEntry />
              <Button
                disabled={busy || !username.trim() || !password}
                fullWidth
                onPress={submit}>
                {busy ? 'Signing in…' : 'Sign in  →'}
              </Button>
              <View accessibilityLabel="Demo accounts" style={styles.demoAccounts}>
                <Text style={styles.demoAccountsTitle}>Demo accounts</Text>
                <View style={styles.demoAccountRow}>
                  <Text style={styles.demoAccountRole}>Survey head</Text>
                  <Text style={styles.demoAccountCredentials}>head / head@123</Text>
                </View>
                <View style={styles.demoAccountRow}>
                  <Text style={styles.demoAccountRole}>Enumerator</Text>
                  <Text style={styles.demoAccountCredentials}>enum1, enum2, enum3 / enum@123</Text>
                </View>
              </View>
              <Text style={styles.demoNote}>Sample credentials for testing only.</Text>
              <Text style={styles.loginFootnote}>◆  Secure access for authorized survey staff</Text>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SitesScreen() {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Site[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState<SiteForm | null>(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    api.get<PageResponse<Site>>('sites.php', {
        q: query.trim(),
        page,
        per_page: PER_PAGE,
      })
      .then((result) => {
        if (!active) return;
        if (result.data.length === 0 && page > 1) {
          setPage((current) => current - 1);
          setLoading(true);
          return;
        }
        setData(result.data);
        setTotal(result.total);
        setError('');
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [page, query, refresh]);

  async function saveSite() {
    if (!form) return;
    setFormError('');
    try {
      const body = { name: form.name.trim(), location_description: form.location_description.trim() };
      if (form.id) await api.put(`sites.php?id=${form.id}`, body);
      else await api.post('sites.php', body);
      setForm(null);
      setLoading(true);
      setRefresh((current) => current + 1);
    } catch (saveError) {
      setFormError(errorMessage(saveError));
    }
  }

  function deleteSite(site: Site) {
    Alert.alert('Delete site?', `Delete "${site.name}" and its sessions and counts?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void api.delete(`sites.php?id=${site.id}`)
            .then(() => {
              setLoading(true);
              setRefresh((current) => current + 1);
            })
            .catch((deleteError: unknown) => setError(errorMessage(deleteError)));
        },
      },
    ]);
  }

  return (
    <View>
      <PageTitle
        title="Count sites"
        action={<Button onPress={() => {
          setFormError('');
          setForm({ name: '', location_description: '' });
        }}>+ New site</Button>}
      />
      {form && (
        <Card style={styles.formCard}>
          <Text style={styles.cardTitle}>{form.id ? 'Edit site' : 'New site'}</Text>
          <Field label="Name" maxLength={120} onChangeText={(name) => setForm({ ...form, name })} value={form.name} placeholder="e.g. Rizal-Mabini Corner" />
          <Field label="Location description" maxLength={255} onChangeText={(location_description) => setForm({ ...form, location_description })} value={form.location_description} placeholder="Describe the intersection" />
          <ErrorBanner message={formError} />
          <View style={styles.actionRow}>
            <Button onPress={() => void saveSite()} disabled={!form.name.trim()}>Save site</Button>
            <Button onPress={() => setForm(null)} variant="secondary">Cancel</Button>
          </View>
        </Card>
      )}
      <Field
        label="Search sites"
        onChangeText={(value) => {
          setQuery(value);
          setPage(1);
          setLoading(true);
        }}
        value={query}
        placeholder="Search by name or location"
      />
      <ErrorBanner message={error} />
      {loading ? <Loading /> : (
        <>
          {data.map((site) => (
            <Card key={site.id} style={styles.listCard}>
              <Text style={styles.cardTitle}>{site.name}</Text>
              <Text style={styles.muted}>{site.location_description || 'No description'}</Text>
              <View style={styles.actionRow}>
                <Button onPress={() => {
                  setFormError('');
                  setForm({ id: site.id, name: site.name, location_description: site.location_description || '' });
                }} variant="secondary">Edit</Button>
                <Button onPress={() => deleteSite(site)} variant="danger">Delete</Button>
              </View>
            </Card>
          ))}
          {data.length === 0 && <Text style={styles.emptyState}>No sites found.</Text>}
          <Pagination page={page} total={total} onPage={(nextPage) => {
            setLoading(true);
            setPage(nextPage);
          }} />
        </>
      )}
    </View>
  );
}

function SessionsScreen({ onOpen }: { onOpen: (sessionId: number) => void }) {
  const [sites, setSites] = useState<Site[]>([]);
  const [enumerators, setEnumerators] = useState<User[]>([]);
  const [filters, setFilters] = useState({ site_id: '', date: '', status: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Session[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [optionsError, setOptionsError] = useState('');
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState<SessionForm | null>(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<PageResponse<Site>>('sites.php', { per_page: 50 }),
      api.get<User[]>('users.php', { role: 'enumerator' }),
    ]).then(([siteResponse, users]) => {
      if (!active) return;
      setSites(siteResponse.data);
      setEnumerators(users);
    }).catch((loadError: unknown) => {
      if (active) setOptionsError(errorMessage(loadError));
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const params: Record<string, string | number> = { page, per_page: PER_PAGE };
    if (filters.site_id) params.site_id = filters.site_id;
    if (filters.date) params.date = filters.date;
    if (filters.status) params.status = filters.status;
    api.get<PageResponse<Session>>('sessions.php', params)
      .then((result) => {
        if (!active) return;
        if (result.data.length === 0 && page > 1) {
          setPage((current) => current - 1);
          setLoading(true);
          return;
        }
        setData(result.data);
        setTotal(result.total);
        setError('');
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [filters, page, refresh]);

  function newSession() {
    setFormError('');
    setForm({ site_id: '', enumerator_id: '', session_date: '', start_hour: '7' });
  }

  async function saveSession() {
    if (!form) return;
    if (!form.site_id || !form.enumerator_id || !form.session_date) {
      setFormError('Choose a site, an enumerator and a date.');
      return;
    }
    setFormError('');
    const body = {
      site_id: Number(form.site_id),
      enumerator_id: Number(form.enumerator_id),
      session_date: form.session_date,
      start_hour: Number(form.start_hour),
    };
    try {
      if (form.id) await api.put(`sessions.php?id=${form.id}`, body);
      else await api.post('sessions.php', body);
      setForm(null);
      setLoading(true);
      setRefresh((current) => current + 1);
    } catch (saveError) {
      setFormError(errorMessage(saveError));
    }
  }

  function deleteSession(session: Session) {
    Alert.alert(
      'Delete session?',
      `Delete the session at ${session.site_name} (${formatDate(session.session_date)}) and its counts?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void api.delete(`sessions.php?id=${session.id}`)
              .then(() => {
                setLoading(true);
                setRefresh((current) => current + 1);
              })
              .catch((deleteError: unknown) => setError(errorMessage(deleteError)));
          },
        },
      ],
    );
  }

  return (
    <View>
      <PageTitle title="Sessions" action={<Button onPress={newSession}>+ New session</Button>} />
      {form && (
        <Card style={styles.formCard}>
          <Text style={styles.cardTitle}>{form.id ? 'Edit session' : 'New session'}</Text>
          <SelectField
            label="Count site"
            options={sites.map((site) => ({ value: String(site.id), label: site.name }))}
            onChange={(site_id) => setForm({ ...form, site_id })}
            value={form.site_id}
          />
          {sites.length === 0 && <Text style={styles.muted}>Create a count site before assigning a session.</Text>}
          <SelectField
            label="Assign to enumerator"
            options={enumerators.map((enumerator) => ({ value: String(enumerator.id), label: enumerator.name }))}
            onChange={(enumerator_id) => setForm({ ...form, enumerator_id })}
            value={form.enumerator_id}
          />
          {enumerators.length === 0 && <Text style={styles.muted}>No enumerator accounts are available.</Text>}
          <Field
            label="Date (YYYY-MM-DD)"
            onChangeText={(session_date) => setForm({ ...form, session_date })}
            value={form.session_date}
            placeholder="2026-12-04"
            maxLength={10}
          />
          <SelectField
            label="Start hour"
            options={HOURS.map((hour) => ({ value: String(hour), label: hourRange(hour) }))}
            onChange={(start_hour) => setForm({ ...form, start_hour })}
            value={form.start_hour}
          />
          <ErrorBanner message={formError} />
          <View style={styles.actionRow}>
            <Button onPress={() => void saveSession()}>Save session</Button>
            <Button onPress={() => setForm(null)} variant="secondary">Cancel</Button>
          </View>
        </Card>
      )}
      <View style={styles.filterGroup}>
        <SelectField
          label="Site filter"
          options={[{ value: '', label: 'All sites' }, ...sites.map((site) => ({ value: String(site.id), label: site.name }))]}
          onChange={(site_id) => {
            setFilters((current) => ({ ...current, site_id }));
            setPage(1);
            setLoading(true);
          }}
          value={filters.site_id}
        />
        <Field
          label="Date filter (YYYY-MM-DD)"
          onChangeText={(date) => {
            setFilters((current) => ({ ...current, date }));
            setPage(1);
            setLoading(true);
          }}
          value={filters.date}
          placeholder="Any date"
          maxLength={10}
        />
        <SelectField
          label="Status filter"
          options={[
            { value: '', label: 'Any status' },
            { value: 'assigned', label: 'Assigned' },
            { value: 'submitted', label: 'Submitted' },
          ]}
          onChange={(status) => {
            setFilters((current) => ({ ...current, status }));
            setPage(1);
            setLoading(true);
          }}
          value={filters.status}
        />
        {(filters.site_id || filters.date || filters.status) && (
          <Button
            onPress={() => {
              setFilters({ site_id: '', date: '', status: '' });
              setPage(1);
              setLoading(true);
            }}
            variant="quiet">Clear filters</Button>
        )}
      </View>
      <ErrorBanner message={error || optionsError} />
      {loading ? <Loading /> : (
        <>
          {data.map((session) => (
            <Card key={session.id} style={styles.listCard}>
              <View style={styles.cardHeadingRow}>
                <Text style={styles.cardTitle}>{session.site_name}</Text>
                <StatusBadge status={session.status} />
              </View>
              <Text style={styles.muted}>{formatDate(session.session_date)} · {hourRange(session.start_hour)}</Text>
              <Text style={styles.muted}>Enumerator: {session.enumerator_name}</Text>
              <View style={styles.actionRow}>
                <Button onPress={() => onOpen(session.id)} variant="secondary">Counts</Button>
                <Button
                  onPress={() => {
                    setFormError('');
                    setForm({
                      id: session.id,
                      site_id: String(session.site_id),
                      enumerator_id: String(session.enumerator_id),
                      session_date: session.session_date,
                      start_hour: String(session.start_hour),
                    });
                  }}
                  variant="secondary">Edit</Button>
                <Button onPress={() => deleteSession(session)} variant="danger">Delete</Button>
              </View>
            </Card>
          ))}
          {data.length === 0 && <Text style={styles.emptyState}>No sessions found.</Text>}
          <Pagination page={page} total={total} onPage={(nextPage) => {
            setLoading(true);
            setPage(nextPage);
          }} />
        </>
      )}
    </View>
  );
}

function MySessionsScreen({ onOpen }: { onOpen: (sessionId: number) => void }) {
  const [status, setStatus] = useState('');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Session[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const params: Record<string, string | number> = { page, per_page: PER_PAGE };
    if (status) params.status = status;
    if (date) params.date = date;
    api.get<PageResponse<Session>>('sessions.php', params)
      .then((result) => {
        if (!active) return;
        setData(result.data);
        setTotal(result.total);
        setError('');
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [date, page, status]);

  return (
    <View>
      <PageTitle title="My sessions" subtitle="Sessions assigned to your account." />
      <SelectField
        label="Status filter"
        options={[
          { value: '', label: 'Any status' },
          { value: 'assigned', label: 'To do (assigned)' },
          { value: 'submitted', label: 'Submitted' },
        ]}
        onChange={(value) => {
          setStatus(value);
          setPage(1);
          setLoading(true);
        }}
        value={status}
      />
      <Field
        label="Date filter (YYYY-MM-DD)"
        onChangeText={(value) => {
          setDate(value);
          setPage(1);
          setLoading(true);
        }}
        value={date}
        placeholder="Any date"
        maxLength={10}
      />
      {(status || date) && (
        <Button onPress={() => {
          setStatus('');
          setDate('');
          setPage(1);
          setLoading(true);
        }} variant="quiet">Clear filters</Button>
      )}
      <ErrorBanner message={error} />
      {loading ? <Loading /> : (
        <>
          {data.map((session) => (
            <Card key={session.id} style={styles.listCard}>
              <View style={styles.cardHeadingRow}>
                <Text style={styles.cardTitle}>{session.site_name}</Text>
                <StatusBadge status={session.status} />
              </View>
              <Text style={styles.muted}>{formatDate(session.session_date)} · {hourRange(session.start_hour)}</Text>
              <Button onPress={() => onOpen(session.id)}>
                {session.status === 'assigned' ? 'Enter counts' : 'View counts'}
              </Button>
            </Card>
          ))}
          {data.length === 0 && <Text style={styles.emptyState}>No sessions assigned to you yet.</Text>}
          <Pagination page={page} total={total} onPage={(nextPage) => {
            setLoading(true);
            setPage(nextPage);
          }} />
        </>
      )}
    </View>
  );
}

function CountsScreen({
  sessionId,
  user,
  onBack,
}: {
  sessionId: number;
  user: User;
  onBack: () => void;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [counts, setCounts] = useState<Partial<Record<VehicleType, Count>>>({});
  const [drafts, setDrafts] = useState<Record<VehicleType, string>>({
    tricycle: '0',
    jeepney: '0',
    car: '0',
    truck: '0',
    motorcycle: '0',
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<Session>('sessions.php', { id: sessionId }),
      api.get<Count[]>('counts.php', { session_id: sessionId }),
    ])
      .then(([sessionResponse, countResponse]) => {
        if (!active) return;
        const map: Partial<Record<VehicleType, Count>> = {};
        countResponse.forEach((count) => { map[count.vehicle_type] = count; });
        const nextDrafts: Record<VehicleType, string> = {
          tricycle: '0',
          jeepney: '0',
          car: '0',
          truck: '0',
          motorcycle: '0',
        };
        VEHICLE_TYPES.forEach((type) => { nextDrafts[type] = String(map[type]?.quantity ?? 0); });
        setSession(sessionResponse);
        setCounts(map);
        setDrafts(nextDrafts);
        setError('');
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(errorMessage(loadError));
        setSession(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [refresh, sessionId]);

  const editable = user.role === 'enumerator' && session?.status === 'assigned';
  const unsaved = useMemo(() => VEHICLE_TYPES.some((type) => {
    const saved = counts[type];
    return saved
      ? drafts[type] !== String(saved.quantity)
      : drafts[type] !== '' && drafts[type] !== '0';
  }), [counts, drafts]);
  const total = VEHICLE_TYPES.reduce((sum, type) => sum + (counts[type]?.quantity || 0), 0);

  function adjust(type: VehicleType, amount: number) {
    setDrafts((current) => ({
      ...current,
      [type]: String(Math.max(0, (Number(current[type]) || 0) + amount)),
    }));
  }

  async function saveCount(type: VehicleType) {
    const raw = drafts[type];
    if (!/^\d+$/.test(raw) || Number(raw) > 100000) {
      setError('Quantity must be a whole number between 0 and 100,000.');
      return;
    }
    const quantity = Number(raw);
    setBusy(type);
    setError('');
    try {
      const existing = counts[type];
      if (existing) {
        await api.put(`counts.php?id=${existing.id}`, { quantity });
        setCounts((current) => ({ ...current, [type]: { ...existing, quantity } }));
      } else {
        const result = await api.post<{ id: number }>('counts.php', {
          session_id: sessionId,
          vehicle_type: type,
          quantity,
        });
        if (!Number.isInteger(result.id) || result.id < 1) {
          throw new Error('The saved count could not be confirmed. Refresh this session before editing it again.');
        }
        setCounts((current) => ({
          ...current,
          [type]: { id: result.id, session_id: sessionId, vehicle_type: type, quantity },
        }));
      }
      setDrafts((current) => ({ ...current, [type]: String(quantity) }));
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setBusy('');
    }
  }

  function removeCount(type: VehicleType) {
    const count = counts[type];
    if (!count) return;
    Alert.alert('Remove count?', `Remove the ${VEHICLES[type].label.toLowerCase()} count?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          setBusy(type);
          void api.delete(`counts.php?id=${count.id}`)
            .then(() => {
              setLoading(true);
              setRefresh((current) => current + 1);
            })
            .catch((removeError: unknown) => setError(errorMessage(removeError)))
            .finally(() => setBusy(''));
        },
      },
    ]);
  }

  function submitSession() {
    if (unsaved) {
      setError('Save all count changes before submitting the session.');
      return;
    }
    Alert.alert('Submit session?', 'After submitting, the counts can no longer be changed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Submit',
        onPress: () => {
          setBusy('submit');
          setError('');
          void api.put(`sessions.php?id=${sessionId}`, { status: 'submitted' })
            .then(() => {
              setLoading(true);
              setRefresh((current) => current + 1);
            })
            .catch((submitError: unknown) => setError(errorMessage(submitError)))
            .finally(() => setBusy(''));
        },
      },
    ]);
  }

  if (loading) return <Loading />;
  if (!session) {
    return (
      <View>
        <Button onPress={onBack} variant="secondary">← Back</Button>
        <ErrorBanner message={error || 'Session not found.'} />
      </View>
    );
  }

  return (
    <View>
      <Button onPress={onBack} variant="secondary">← Back</Button>
      <Card>
        <View style={styles.cardHeadingRow}>
          <Text style={styles.cardTitle}>{session.site_name}</Text>
          <StatusBadge status={session.status} />
        </View>
        <Text style={styles.muted}>{formatDate(session.session_date)} · {hourRange(session.start_hour)}</Text>
        <Text style={styles.muted}>Enumerator: {session.enumerator_name}</Text>
        <Text style={styles.totalCount}>{total} vehicles saved</Text>
      </Card>
      {!editable && (
        <Text style={styles.notice}>
          {session.status === 'submitted'
            ? '🔒 This session was submitted and is locked.'
            : 'Read only: only the assigned enumerator enters counts.'}
        </Text>
      )}
      <ErrorBanner message={error} />
      {VEHICLE_TYPES.map((type) => {
        const count = counts[type];
        const dirty = count ? drafts[type] !== String(count.quantity) : drafts[type] !== '' && drafts[type] !== '0';
        return (
          <Card key={type} style={styles.countCard}>
            <View style={styles.cardHeadingRow}>
              <Text style={styles.countLabel}>{VEHICLES[type].icon} {VEHICLES[type].label}</Text>
              {!editable && <Text style={styles.countValue}>{count?.quantity ?? '—'}</Text>}
            </View>
            {editable && (
              <>
                <View style={styles.counterRow}>
                  <Button disabled={busy === type} onPress={() => adjust(type, -1)} variant="secondary">−</Button>
                  <TextInput
                    accessibilityLabel={`${VEHICLES[type].label} quantity`}
                    keyboardType="number-pad"
                    onChangeText={(value) => setDrafts((current) => ({ ...current, [type]: value }))}
                    style={styles.quantityInput}
                    value={drafts[type]}
                  />
                  <Button disabled={busy === type} onPress={() => adjust(type, 1)} variant="secondary">+</Button>
                </View>
                <View style={styles.actionRow}>
                  <Button disabled={busy === type || (!dirty && Boolean(count))} onPress={() => void saveCount(type)}>
                    {count && !dirty ? 'Saved ✓' : 'Save count'}
                  </Button>
                  {count && <Button disabled={busy === type} onPress={() => removeCount(type)} variant="danger">Remove</Button>}
                </View>
              </>
            )}
          </Card>
        );
      })}
      {editable && (
        <Button disabled={busy === 'submit'} onPress={submitSession}>
          {busy === 'submit' ? 'Submitting…' : 'Submit session'}
        </Button>
      )}
    </View>
  );
}

function ResultsScreen() {
  const { width } = useWindowDimensions();
  const [sites, setSites] = useState<SiteResult[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get<SiteResult[]>('results.php')
      .then((result) => {
        if (active) setSites(result);
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError));
      });
    return () => { active = false; };
  }, []);

  return (
    <View>
      <PageTitle title="Results" subtitle="Computed from submitted sessions only." />
      <ErrorBanner message={error} />
      {!sites && !error && <Loading />}
      {sites?.length === 0 && <Text style={styles.emptyState}>No sites yet.</Text>}
      {sites?.map((site) => {
        const hours = Object.entries(site.hour_totals || {})
          .map(([hour, quantity]) => [Number(hour), Number(quantity)] as const)
          .sort((left, right) => left[0] - right[0]);
        const maxHour = Math.max(1, ...hours.map(([, quantity]) => quantity));
        return (
          <Card key={site.id} style={styles.resultCard}>
            <Text style={styles.cardTitle}>{site.name}</Text>
            {site.total_vehicles === 0 ? (
              <Text style={styles.muted}>No submitted counts yet for this site.</Text>
            ) : (
              <>
                <View style={[styles.statsRow, width < 360 && styles.statsColumn]}>
                  <View style={styles.statBox}>
                    <Text style={styles.statLabel}>Peak hour</Text>
                    <Text style={styles.statValue}>
                      {site.peak_hour === null ? '—' : hourRange(site.peak_hour)}
                    </Text>
                    <Text style={styles.muted}>{site.peak_hour_total} vehicles</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statLabel}>Total vehicles</Text>
                    <Text style={styles.statValue}>{site.total_vehicles}</Text>
                  </View>
                </View>
                <Text style={styles.sectionHeading}>Share by vehicle type</Text>
                {VEHICLE_TYPES.map((type) => (
                  <BarRow
                    key={type}
                    label={`${VEHICLES[type].icon} ${VEHICLES[type].label}`}
                    value={site.vehicle_share_percent[type]}
                    detail={`(${site.vehicle_totals[type]})`}
                    percent
                  />
                ))}
                <Text style={styles.sectionHeading}>Vehicles per hour</Text>
                {hours.map(([hour, quantity]) => (
                  <BarRow
                    key={hour}
                    label={`${formatHour(hour)}${hour === site.peak_hour ? ' ★' : ''}`}
                    value={quantity}
                    max={maxHour}
                    highlight={hour === site.peak_hour}
                  />
                ))}
              </>
            )}
          </Card>
        );
      })}
    </View>
  );
}

function OverviewScreen() {
  const { width } = useWindowDimensions();
  const [range, setRange] = useState<OverviewRange>('all');
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const dates = overviewRangeParams(range);

    Promise.all([
      api.get<PageResponse<Site>>('sites.php', { page: 1, per_page: 1 }),
      api.get<PageResponse<Session>>('sessions.php', { ...dates, page: 1, per_page: 1 }),
      api.get<PageResponse<Session>>('sessions.php', { ...dates, page: 1, per_page: 1, status: 'submitted' }),
      api.get<PageResponse<Session>>('sessions.php', { ...dates, page: 1, per_page: 5 }),
      api.get<SiteResult[]>('results.php', dates),
    ])
      .then(([siteSummary, sessionSummary, submittedSummary, recentSummary, sites]) => {
        if (!active) return;
        setData({
          siteCount: Number(siteSummary.total) || 0,
          sessionCount: Number(sessionSummary.total) || 0,
          submittedCount: Number(submittedSummary.total) || 0,
          recent: recentSummary.data,
          sites,
        });
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [range]);

  const summary = useMemo(() => {
    if (!data) return null;
    const vehicleTotals = Object.fromEntries(VEHICLE_TYPES.map((type) => [type, 0])) as Record<VehicleType, number>;
    const hourTotals: Record<string, number> = {};
    data.sites.forEach((site) => {
      VEHICLE_TYPES.forEach((type) => { vehicleTotals[type] += Number(site.vehicle_totals[type]) || 0; });
      Object.entries(site.hour_totals || {}).forEach(([hour, quantity]) => {
        hourTotals[hour] = (hourTotals[hour] || 0) + Number(quantity);
      });
    });
    const totalVehicles = Object.values(vehicleTotals).reduce((sum, quantity) => sum + quantity, 0);
    const submittedCount = Math.min(data.sessionCount, data.submittedCount);
    const completion = data.sessionCount ? Math.round((submittedCount / data.sessionCount) * 100) : 0;
    const sitesByVolume = [...data.sites]
      .filter((site) => site.total_vehicles > 0)
      .sort((left, right) => right.total_vehicles - left.total_vehicles)
      .slice(0, 5);
    const hoursByVolume = Object.entries(hourTotals)
      .map(([hour, quantity]) => [Number(hour), quantity] as const)
      .filter(([, quantity]) => quantity > 0)
      .sort((left, right) => right[1] - left[1])
      .slice(0, 6);
    return {
      vehicleTotals,
      totalVehicles,
      submittedCount,
      assignedCount: data.sessionCount - submittedCount,
      completion,
      sitesByVolume,
      hoursByVolume,
      maxSite: Math.max(1, ...sitesByVolume.map((site) => Number(site.total_vehicles))),
      maxHour: Math.max(1, ...hoursByVolume.map(([, quantity]) => quantity)),
    };
  }, [data]);

  return (
    <View>
      <PageTitle title="Overview" subtitle="Survey activity and submitted traffic counts." />
      <View accessibilityLabel="Dashboard date range" style={styles.overviewRangeGroup}>
        {OVERVIEW_RANGES.map((item) => {
          const selected = range === item.value;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={item.value}
              onPress={() => {
                if (range !== item.value) {
                  setLoading(true);
                  setData(null);
                  setError('');
                  setRange(item.value);
                }
              }}
              style={({ pressed }) => [
                styles.overviewRangeChip,
                selected && styles.overviewRangeChipActive,
                pressed && styles.buttonPressed,
              ]}>
              <Text style={[styles.overviewRangeText, selected && styles.overviewRangeTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <ErrorBanner message={error} />
      {loading ? <Loading /> : summary && data ? (
        <>
          <View style={styles.overviewKpiGrid}>
            {[
              { label: 'Count sites', value: data.siteCount.toLocaleString(), detail: 'Across the project' },
              { label: 'Sessions', value: data.sessionCount.toLocaleString(), detail: `${summary.assignedCount} assigned · ${summary.submittedCount} submitted` },
              { label: 'Completion rate', value: `${summary.completion}%`, detail: `${summary.submittedCount} submitted sessions`, highlight: true },
              { label: 'Vehicles counted', value: summary.totalVehicles.toLocaleString(), detail: 'Submitted sessions only' },
            ].map((metric) => (
              <Card
                key={metric.label}
                style={[
                  styles.overviewKpiCard,
                  width >= 720 && styles.overviewKpiWide,
                  metric.highlight && styles.overviewKpiHighlight,
                  width < 360 && styles.overviewKpiFull,
                ]}>
                <Text style={styles.overviewKpiLabel}>{metric.label}</Text>
                <Text style={styles.overviewKpiValue}>{metric.value}</Text>
                <Text style={styles.muted}>{metric.detail}</Text>
              </Card>
            ))}
          </View>

          <View style={[styles.overviewAnalyticsGrid, width >= 720 && styles.overviewAnalyticsGridWide]}>
            <View style={[styles.overviewAnalyticsColumn, width >= 720 && styles.overviewAnalyticsColumnWide]}>
              <Card style={styles.overviewPanel}>
                <View style={styles.overviewPanelHeading}>
                  <Text style={styles.cardTitle}>Session progress</Text>
                  <Text style={styles.overviewProgressValue}>{summary.completion}%</Text>
                </View>
                <Text style={styles.muted}>
                  {summary.submittedCount} submitted · {summary.assignedCount} assigned
                </Text>
                <View
                  accessibilityLabel={`Session completion ${summary.completion}%`}
                  style={styles.overviewProgressTrack}>
                  <View style={[styles.overviewProgressFill, { width: `${summary.completion}%` }]} />
                </View>
              </Card>

              <Card style={styles.overviewPanel}>
                <View style={styles.overviewPanelHeading}>
                  <Text style={styles.cardTitle}>Vehicles by type</Text>
                  <Text style={styles.muted}>Submitted counts</Text>
                </View>
                {summary.totalVehicles > 0 ? VEHICLE_TYPES.map((type) => {
                  const quantity = summary.vehicleTotals[type];
                  const share = Math.round((quantity / summary.totalVehicles) * 1000) / 10;
                  return (
                    <BarRow
                      key={type}
                      label={`${VEHICLES[type].icon} ${VEHICLES[type].label}`}
                      value={share}
                      detail={`(${quantity.toLocaleString()})`}
                      percent
                    />
                  );
                }) : <Text style={styles.emptyState}>No submitted counts in this period.</Text>}
              </Card>
            </View>
            <View style={[styles.overviewAnalyticsColumn, width >= 720 && styles.overviewAnalyticsColumnWide]}>
              <Card style={styles.overviewPanel}>
                <View style={styles.overviewPanelHeading}>
                  <Text style={styles.cardTitle}>Busiest hours</Text>
                  <Text style={styles.muted}>Vehicles by start hour</Text>
                </View>
                {summary.hoursByVolume.length > 0 ? summary.hoursByVolume.map(([hour, quantity]) => (
                  <BarRow
                    key={hour}
                    label={formatHour(hour)}
                    value={quantity}
                    max={summary.maxHour}
                    highlight={hour === summary.hoursByVolume[0][0]}
                  />
                )) : <Text style={styles.emptyState}>No hourly data in this period.</Text>}
              </Card>

              <Card style={styles.overviewPanel}>
                <View style={styles.overviewPanelHeading}>
                  <Text style={styles.cardTitle}>Top count sites</Text>
                  <Text style={styles.muted}>By submitted vehicles</Text>
                </View>
                {summary.sitesByVolume.length > 0 ? summary.sitesByVolume.map((site) => (
                  <BarRow
                    key={site.id}
                    label={site.name}
                    value={site.total_vehicles}
                    max={summary.maxSite}
                  />
                )) : <Text style={styles.emptyState}>No submitted counts in this period.</Text>}
              </Card>
            </View>
          </View>

          <Card style={styles.overviewPanel}>
            <View style={styles.overviewPanelHeading}>
              <Text style={styles.cardTitle}>Recent sessions</Text>
              <Text style={styles.muted}>Latest in the selected period</Text>
            </View>
            {data.recent.map((session) => (
              <View key={session.id} style={styles.overviewRecentRow}>
                <View style={styles.overviewRecentInfo}>
                  <Text numberOfLines={1} style={styles.cardTitle}>{session.site_name}</Text>
                  <Text style={styles.muted}>
                    {formatDate(session.session_date)} · {hourRange(session.start_hour)}
                  </Text>
                  <Text style={styles.muted}>Enumerator: {session.enumerator_name}</Text>
                </View>
                <StatusBadge status={session.status} />
              </View>
            ))}
            {data.recent.length === 0 && (
              <Text style={styles.emptyState}>No sessions in this date range.</Text>
            )}
          </Card>
        </>
      ) : null}
    </View>
  );
}

function BarRow({
  label,
  value,
  detail = '',
  max = 100,
  percent = false,
  highlight = false,
}: {
  label: string;
  value: number;
  detail?: string;
  max?: number;
  percent?: boolean;
  highlight?: boolean;
}) {
  const width = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <View style={styles.barRow}>
      <Text style={styles.barLabel}>{label}</Text>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, highlight && styles.barFillHot, { width: `${width}%` }]} />
      </View>
      <Text numberOfLines={1} style={styles.barValue}>{percent ? `${value}% ` : value}{detail}</Text>
    </View>
  );
}

export default function TrafficSurveyApp() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [authError, setAuthError] = useState('');
  const [page, setPage] = useState<Page>('overview');
  const [sessionId, setSessionId] = useState<number | null>(null);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setSessionId(null);
      setAuthError('Your session expired. Please sign in again.');
    });
    api.get<User>('login.php')
      .then((currentUser) => {
        setUser(currentUser);
        setPage(currentUser.role === 'survey_head' ? 'overview' : 'mine');
      })
      .catch((error) => {
        const message = errorMessage(error);
        if (!message.includes('401') && message !== 'Not logged in') setAuthError(message);
      })
      .finally(() => setChecking(false));
    return () => setUnauthorizedHandler(undefined);
  }, []);

  async function login(username: string, password: string) {
    const signedIn = await api.post<User>('login.php', { username, password });
    setAuthError('');
    setUser(signedIn);
    setPage(signedIn.role === 'survey_head' ? 'overview' : 'mine');
  }

  async function logout() {
    try {
      await api.delete('login.php');
      setUser(null);
      setSessionId(null);
      setAuthError('');
    } catch (logoutError) {
      setAuthError(errorMessage(logoutError));
    }
  }

  if (checking) {
    return <SafeAreaView style={styles.safeArea}><Loading /></SafeAreaView>;
  }
  if (!user) return <LoginScreen initialError={authError} onLogin={login} />;

  const pages: { key: Page; label: string }[] = user.role === 'survey_head'
    ? [{ key: 'overview', label: 'Overview' }, { key: 'sites', label: 'Sites' }, { key: 'sessions', label: 'Sessions' }, { key: 'results', label: 'Results' }]
    : [{ key: 'mine', label: 'My sessions' }];

  function openCounts(id: number) {
    setSessionId(id);
    setPage('counts');
  }

  function backToList() {
    setSessionId(null);
    setPage(user?.role === 'survey_head' ? 'sessions' : 'mine');
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.appHeader}>
        <View style={styles.headerTopRow}>
          <View style={styles.brandContainer}>
            <BrandMark />
            <View>
              <Text style={styles.headerTitle}>BilangSasakyan</Text>
              <Text style={styles.headerSubtitle}>Traffic Count Survey</Text>
            </View>
          </View>
        </View>
        <View style={styles.identityRow}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{user.name.charAt(0).toUpperCase()}</Text></View>
          <View style={styles.identityInfo}>
            <Text style={styles.userName}>{user.name}</Text>
            <Text style={styles.roleLabel}>{user.role === 'survey_head' ? 'Survey head' : 'Enumerator'}</Text>
          </View>
          <View style={styles.identitySpacer} />
          <Button onPress={() => void logout()} variant="header">Log out</Button>
        </View>
      </View>
      {page !== 'counts' && (
        <View style={styles.navContent}>
          <View style={[styles.navTabs, pages.length === 1 && styles.navTabsSingle]}>
            {pages.map((item) => (
              <Animated.View key={item.key} layout={smoothLayout} style={styles.navTabSlot}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: page === item.key }}
                  onPress={() => setPage(item.key)}
                  style={[styles.navItem, page === item.key && styles.navItemActive]}>
                  <Text numberOfLines={1} style={[styles.navLabel, page === item.key && styles.navLabelActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              </Animated.View>
            ))}
          </View>
        </View>
      )}
      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <Animated.View
          key={page === 'counts' ? `counts-${sessionId}` : page}
          entering={fadeIn}
          style={styles.animatedScreen}>
          {page === 'overview' && user.role === 'survey_head' && <OverviewScreen />}
          {page === 'sites' && user.role === 'survey_head' && <SitesScreen />}
          {page === 'sessions' && user.role === 'survey_head' && <SessionsScreen onOpen={openCounts} />}
          {page === 'results' && user.role === 'survey_head' && <ResultsScreen />}
          {page === 'mine' && user.role === 'enumerator' && <MySessionsScreen onOpen={openCounts} />}
          {page === 'counts' && sessionId !== null && (
            <CountsScreen key={sessionId} sessionId={sessionId} user={user} onBack={backToList} />
          )}
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const COLORS = {
  navy: '#245C4B',
  navyDark: '#1D4B3C',
  paleBlue: '#EDF3EE',
  background: '#F4F3EF',
  white: '#FFFFFF',
  text: '#1D2B25',
  muted: '#6B6A65',
  border: '#E3E7E2',
  red: '#B3261E',
  paleRed: '#FBEFED',
  green: '#245C4B',
  paleGreen: '#EDF3EE',
  amber: '#88641E',
  paleAmber: '#F8F1DF',
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  loginContainer: { flex: 1, justifyContent: 'center' },
  loginContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 24 },
  loginCard: {
    alignSelf: 'center',
    backgroundColor: COLORS.white,
    borderColor: 'rgba(32, 54, 45, .08)',
    borderRadius: 16,
    borderWidth: 1,
    maxWidth: 480,
    overflow: 'hidden',
    width: '100%',
    shadowColor: '#25312A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 28,
    elevation: 3,
  },
  loginIntro: {
    backgroundColor: '#19382F',
    justifyContent: 'space-between',
    minHeight: 245,
    overflow: 'hidden',
    paddingHorizontal: 26,
    paddingVertical: 24,
  },
  loginBrand: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  loginBrandText: { color: '#F5F5EE', fontSize: 16, fontWeight: '600', letterSpacing: -0.3 },
  loginMessage: { marginTop: 30 },
  loginEyebrow: { color: '#839C87', fontSize: 10, fontWeight: '700', letterSpacing: 1.6, marginBottom: 13 },
  loginTitle: {
    color: '#F5F5EE',
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }),
    fontSize: 34,
    fontWeight: '400',
    letterSpacing: -1.7,
    lineHeight: 39,
  },
  loginDescription: { color: 'rgba(245, 245, 238, .72)', display: 'none', fontSize: 14, lineHeight: 23, marginTop: 18 },
  loginFooter: { alignItems: 'center', display: 'none', flexDirection: 'row', gap: 12, marginTop: 20 },
  loginFooterLine: { backgroundColor: '#D7BC7A', height: 1, width: 30 },
  loginFooterText: { color: 'rgba(245, 245, 238, .7)', fontSize: 12 },
  loginFormContent: { backgroundColor: COLORS.white, gap: 15, paddingHorizontal: 30, paddingVertical: 30 },
  loginFormEyebrow: { color: COLORS.navy, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: -8 },
  loginSubtitle: { color: '#78827D', fontSize: 14, lineHeight: 22, marginTop: -7, marginBottom: 4 },
  demoAccounts: { backgroundColor: '#F7F9F6', borderColor: '#E4EAE4', borderRadius: 10, borderWidth: 1, marginTop: 1, paddingHorizontal: 13, paddingTop: 12, paddingBottom: 6 },
  demoAccountsTitle: { color: '#34443D', fontSize: 12, fontWeight: '700', marginBottom: 5 },
  demoAccountRow: { borderTopColor: '#E8EEE8', borderTopWidth: StyleSheet.hairlineWidth, gap: 3, paddingVertical: 8 },
  demoAccountRole: { color: '#34443D', fontSize: 12, fontWeight: '600' },
  demoAccountCredentials: { color: '#6B756F', fontSize: 11 },
  demoNote: { color: '#8A938E', fontSize: 11, marginTop: -7, textAlign: 'center' },
  brandMark: {
    alignItems: 'center',
    borderColor: '#DBE5DC',
    borderRadius: 9,
    borderWidth: 1,
    gap: 3,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  brandMarkDark: { borderColor: 'rgba(245, 245, 238, .34)' },
  brandLine: { backgroundColor: '#D7BC7A', borderRadius: 3, height: 3 },
  brandLineShort: { width: 12 },
  brandLineLong: { backgroundColor: '#A9C5A5', width: 17 },
  brandLineLight: { backgroundColor: '#F5F5EE', width: 10 },
  brandContainer: { alignItems: 'center', flexDirection: 'row', gap: 11 },
  loginHeading: {
    color: '#172A25',
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }),
    fontSize: 28,
    fontWeight: '400',
    letterSpacing: -1,
  },
  loginFootnote: { color: '#8A938E', fontSize: 12, marginTop: 7 },
  appHeader: {
    backgroundColor: COLORS.white,
    borderBottomColor: COLORS.border,
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  headerTopRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerTitle: { color: '#203B30', fontSize: 16, fontWeight: '700', letterSpacing: -0.4 },
  headerSubtitle: { color: COLORS.muted, fontSize: 11, marginTop: 2 },
  avatar: { alignItems: 'center', backgroundColor: '#EDF3EE', borderRadius: 19, height: 38, justifyContent: 'center', width: 38 },
  avatarText: { color: '#315D49', fontSize: 14, fontWeight: '700' },
  identityRow: { alignItems: 'center', flexDirection: 'row', gap: 10, marginTop: 12 },
  identityInfo: { gap: 3 },
  identitySpacer: { flex: 1 },
  userName: { color: '#34443B', fontSize: 13, fontWeight: '700' },
  roleLabel: { alignSelf: 'flex-start', backgroundColor: '#EDF3EE', borderRadius: 999, color: COLORS.navy, fontSize: 10, fontWeight: '600', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3 },
  navContent: {
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderBottomColor: COLORS.border,
    borderBottomWidth: 1,
    justifyContent: 'center',
    minHeight: 50,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  navTabs: { flexDirection: 'row', gap: 6, maxWidth: 420, width: '100%' },
  navTabsSingle: { maxWidth: '100%', width: 180 },
  navTabSlot: { flex: 1, minWidth: 0 },
  navItem: { alignItems: 'center', borderColor: 'transparent', borderRadius: 8, borderWidth: 1, justifyContent: 'center', minHeight: 38, paddingHorizontal: 6, paddingVertical: 8 },
  navItemActive: { backgroundColor: '#EDF3EE', borderColor: '#E2EBE3' },
  navLabel: { color: '#68746D', fontSize: 14, fontWeight: '500' },
  navLabelActive: { color: COLORS.navy, fontWeight: '600' },
  mainScroll: { flex: 1 },
  content: { gap: 12, paddingHorizontal: 16, paddingTop: 28, paddingBottom: 44 },
  animatedScreen: { flexGrow: 1 },
  toolbar: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between', marginBottom: 8 },
  pageTitle: { flex: 1, gap: 4 },
  heading: {
    color: '#21382E',
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }),
    fontSize: 26,
    fontWeight: '400',
    letterSpacing: -1,
  },
  muted: { color: COLORS.muted, fontSize: 13, lineHeight: 19 },
  card: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.border,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
    marginBottom: 4,
    padding: 18,
    shadowColor: '#25312A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.035,
    shadowRadius: 16,
    elevation: 1,
  },
  formCard: { marginTop: 4 },
  listCard: { gap: 9 },
  cardTitle: { color: '#273C31', flexShrink: 1, fontSize: 16, fontWeight: '700' },
  cardHeadingRow: { alignItems: 'center', flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  field: { gap: 6 },
  fieldLabel: { color: '#394940', fontSize: 13, fontWeight: '600' },
  input: {
    alignItems: 'center',
    backgroundColor: '#FCFCFA',
    borderColor: '#DFE4DF',
    borderRadius: 8,
    borderWidth: 1,
    color: '#24352C',
    flexDirection: 'row',
    fontSize: 15,
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inputText: { color: '#24352C', fontSize: 15 },
  placeholderText: { color: '#8A938E', fontSize: 15 },
  selectChevron: { color: COLORS.muted, fontSize: 19, marginLeft: 8 },
  multilineInput: { minHeight: 76, textAlignVertical: 'top' },
  button: { alignItems: 'center', alignSelf: 'flex-start', borderRadius: 9, borderWidth: 1, justifyContent: 'center', minHeight: 42, paddingHorizontal: 14, paddingVertical: 9 },
  buttonFullWidth: { alignSelf: 'stretch', minHeight: 50, marginTop: 2 },
  button_primary: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  button_secondary: { backgroundColor: COLORS.white, borderColor: '#DCE5DD' },
  button_danger: { backgroundColor: COLORS.white, borderColor: '#EAD4D0' },
  button_quiet: { backgroundColor: 'transparent', borderColor: 'transparent', paddingHorizontal: 4 },
  button_header: { backgroundColor: COLORS.white, borderColor: '#DCE5DD', minHeight: 36, paddingHorizontal: 11 },
  buttonDisabled: { opacity: 0.45 },
  buttonPressed: { opacity: 0.75 },
  buttonText: { color: COLORS.white, fontSize: 14, fontWeight: '600' },
  buttonSecondaryText: { color: COLORS.navy },
  buttonDangerText: { color: COLORS.red },
  buttonQuietText: { color: COLORS.navy },
  buttonHeaderText: { color: COLORS.navy },
  actionRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 3 },
  errorBanner: { backgroundColor: COLORS.paleRed, borderRadius: 8, padding: 11 },
  errorText: { color: '#9F332B', fontSize: 13, lineHeight: 19 },
  emptyState: { color: COLORS.muted, paddingVertical: 20, textAlign: 'center' },
  loading: { paddingVertical: 28 },
  badge: { borderRadius: 999, fontSize: 11, fontWeight: '600', overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 5 },
  badgeSubmitted: { backgroundColor: COLORS.paleGreen, color: COLORS.navy },
  badgeAssigned: { backgroundColor: COLORS.paleAmber, color: COLORS.amber },
  pagination: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  filterGroup: { gap: 10, marginTop: 4 },
  modalScrim: { backgroundColor: '#0008', flex: 1, justifyContent: 'flex-end' },
  modalPanel: { backgroundColor: COLORS.white, borderTopLeftRadius: 18, borderTopRightRadius: 18, gap: 10, maxHeight: '75%', padding: 20 },
  modalTitle: { color: COLORS.navy, fontSize: 19, fontWeight: '700', paddingBottom: 4 },
  optionRow: { alignItems: 'center', borderBottomColor: COLORS.border, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', justifyContent: 'space-between', minHeight: 48, paddingVertical: 10 },
  optionText: { color: COLORS.text, flex: 1, fontSize: 15 },
  optionSelected: { color: COLORS.navy, fontWeight: '700' },
  totalCount: { color: '#2C4939', fontSize: 17, fontWeight: '700', marginTop: 3 },
  notice: { backgroundColor: '#EDF3EE', borderColor: '#D5E2D7', borderRadius: 10, borderWidth: 1, color: '#365447', fontSize: 13, lineHeight: 19, padding: 13 },
  countCard: { gap: 10 },
  countLabel: { color: '#344A3D', fontSize: 16, fontWeight: '600' },
  countValue: { color: '#2C4939', fontSize: 20, fontWeight: '700' },
  counterRow: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  quantityInput: { backgroundColor: '#FCFCFA', borderColor: '#DFE4DF', borderRadius: 8, borderWidth: 1, color: COLORS.text, flex: 1, fontSize: 20, fontWeight: '600', minHeight: 44, paddingHorizontal: 12, textAlign: 'center' },
  resultCard: { gap: 14 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statsColumn: { flexDirection: 'column' },
  statBox: { backgroundColor: '#F6F7F4', borderColor: '#EDF0EB', borderRadius: 11, borderWidth: 1, flex: 1, gap: 4, minWidth: 140, padding: 12 },
  statLabel: { color: COLORS.muted, fontSize: 12 },
  statValue: { color: '#294435', fontSize: 17, fontWeight: '700' },
  sectionHeading: { color: '#405047', fontSize: 12, fontWeight: '700', letterSpacing: 0.6, marginTop: 4, textTransform: 'uppercase' },
  barRow: { alignItems: 'center', flexDirection: 'row', gap: 7, minHeight: 26 },
  barLabel: { color: '#526057', fontSize: 11, width: 94 },
  barTrack: { backgroundColor: '#ECEFE9', borderRadius: 999, flex: 1, height: 9, overflow: 'hidden' },
  barFill: { backgroundColor: COLORS.navy, borderRadius: 6, height: '100%' },
  barFillHot: { backgroundColor: '#BD9850' },
  overviewRangeGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  overviewRangeChip: {
    alignItems: 'center',
    backgroundColor: '#F0F4F1',
    borderColor: '#DCE7DF',
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 13,
  },
  overviewRangeChipActive: { backgroundColor: '#1F6B52', borderColor: '#1F6B52' },
  overviewRangeText: { color: '#52665A', fontSize: 12, fontWeight: '600' },
  overviewRangeTextActive: { color: COLORS.white },
  overviewKpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  overviewKpiCard: { flexBasis: '45%', flexGrow: 1, gap: 4, marginBottom: 0, minWidth: 145, padding: 14 },
  overviewKpiWide: { flexBasis: '22%' },
  overviewKpiFull: { flexBasis: '100%' },
  overviewKpiHighlight: { backgroundColor: '#EDF6EF', borderColor: '#CFE2D4' },
  overviewKpiLabel: { color: '#617267', fontSize: 12, fontWeight: '600' },
  overviewKpiValue: { color: '#1E3D2E', fontSize: 24, fontVariant: ['tabular-nums'], fontWeight: '700', letterSpacing: -0.5 },
  overviewAnalyticsGrid: { flexDirection: 'column', gap: 12, marginBottom: 12 },
  overviewAnalyticsGridWide: { alignItems: 'flex-start', flexDirection: 'row' },
  overviewAnalyticsColumn: { gap: 12, minWidth: 0 },
  overviewAnalyticsColumnWide: { flex: 1 },
  overviewPanel: { gap: 11, marginBottom: 0 },
  overviewPanelHeading: { alignItems: 'flex-start', flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'space-between' },
  overviewProgressValue: { color: '#1F6B52', fontSize: 20, fontVariant: ['tabular-nums'], fontWeight: '700' },
  overviewProgressTrack: { backgroundColor: '#E8EEE9', borderRadius: 999, height: 10, overflow: 'hidden' },
  overviewProgressFill: { backgroundColor: '#287252', borderRadius: 999, height: '100%' },
  overviewRecentRow: { alignItems: 'flex-start', borderTopColor: '#EDF1ED', borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', gap: 10, paddingTop: 12 },
  overviewRecentInfo: { flex: 1, gap: 3, minWidth: 0 },
  barValue: { color: COLORS.text, fontSize: 11, minWidth: 72, textAlign: 'right' },
});
