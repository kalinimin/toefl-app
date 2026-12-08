import { useState } from 'react';
import { TextInput } from 'react-native';
import { useProgress } from '../lib/progress-store';
import { Button, Card, T, useColors } from './ui';

export function ProgressSettings() {
  const { store, status, ready, connected, localError } = useProgress();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const c = useColors();
  async function changeConnection() {
    setBusy(true);
    setError('');
    try {
      if (connected && !code) await store.disconnect();
      else await store.connect(code);
      setCode('');
    } catch (e) {
      setError(e instanceof TypeError ? 'Нет связи с сервером.' : e instanceof Error ? e.message : 'Не удалось подключиться.');
    } finally { setBusy(false); }
  }
  return <Card>
    <T v="heading">Синхронизация прогресса</T>
    <T v="small">Введите один личный код на телефоне и компьютере. После подключения черновики, место в уроке и результаты сохраняются в вашем проекте Netlify.</T>
    <TextInput accessibilityLabel="Личный код синхронизации" secureTextEntry autoCapitalize="none" autoCorrect={false}
      placeholder="Личный код" value={code} onChangeText={setCode} placeholderTextColor={c.muted}
      style={{ padding: 12, color: c.text, borderColor: c.border, borderWidth: 1, borderRadius: 8 }} />
    <Button title={connected && !code ? 'Отключить это устройство' : 'Подключить устройство'}
      busy={busy} disabled={!ready || (!connected && !code.trim())} onPress={changeConnection} />
    {connected && <Button title="Синхронизировать сейчас" secondary onPress={store.sync} />}
    <T v={error || localError ? 'danger' : 'small'}>{error || localError || status}</T>
  </Card>;
}
