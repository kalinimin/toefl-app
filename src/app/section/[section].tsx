import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Badge, Card, Screen, T } from '../../components/ui';
import type { TaskRow } from '../../lib/db';
import { useStorage } from '../../lib/storage';
import { lessonKey } from '../../lib/progress';
import { useProgress } from '../../lib/progress-store';
import { isTaskType, SECTIONS, TASK_TYPES, type Section } from '../../lib/types';

export default function SectionScreen() {
  const { section } = useLocalSearchParams<{ section: Section }>();
  const db = useStorage();
  const { lessons } = useProgress();
  const [rows, setRows] = useState<TaskRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const meta = SECTIONS.find((s) => s.id === section);

  useFocusEffect(
    useCallback(() => {
      if (!meta) return;
      let active = true;
      setError(null);
      db.listTasks(meta.id).then((items) => {
        if (active) setRows(items);
      }).catch((e: Error) => {
        if (active) setError(e.message);
      });
      return () => { active = false; };
    }, [db, meta]),
  );

  // Группировка по типу задания, в порядке из TASK_TYPES
  const groups = Object.entries(TASK_TYPES)
    .filter(([, t]) => t.section === section)
    .map(([type, t]) => ({ type, title: t.title, items: (rows ?? []).filter((r) => r.type === type) }));

  return (
    <Screen>
      <Stack.Screen options={{ title: meta?.title ?? '' }} />
      {section === 'foundations' && <Card>
        <T v="heading">30 минут в день до 20 января</T>
        <T>5 минут — вспомните вчерашние выражения. 10 минут — прочитайте текст и найдите фразу, которая подтверждает ответ. 5 минут — соберите и напишите свои предложения. 10 минут — ответьте вслух, сверьтесь с образцом и попробуйте ещё раз со своим примером.</T>
        <T v="muted">Каждую неделю открывайте новый урок в первый и четвёртый день. На следующий день перескажите текст по памяти и перенесите две фразы в другую ситуацию. В третий день возьмите задание из Reading, в шестой — из Speaking. На седьмой день повторите самый трудный вопрос и чередуйте Listening и Writing по неделям.</T>
        <T v="small">20 ноября – 14 января · восемь недель по два урока. 15–16 января повторите два трудных урока, 17 января пройдите текст из Reading, 18-го — интервью из Speaking. 19-го перескажите знакомый текст и повторите свои полезные выражения.</T>
      </Card>}
      {!meta && <T v="danger">Раздел не найден.</T>}
      {error && <T v="danger">{error}</T>}
      {rows && rows.length === 0 && (
        <T v="muted">Заданий пока нет. Вернитесь на главный экран и нажмите «Обновить задания».</T>
      )}
      {groups.map((g) => (
        <View key={g.type} style={{ gap: 8 }}>
          <T v="heading" style={{ marginTop: 8 }}>
            {g.title}
          </T>
          {g.items.length === 0 && <T v="small">нет заданий</T>}
          {g.items.map((r) => {
            const lesson = lessons[lessonKey(r.id, r.version)];
            const completed = lesson ? lesson.round - 1 + Number(lesson.finished) : 0;
            return (
              <Card key={r.id} href={{ pathname: '/task/[id]', params: { id: r.id } }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <T style={{ flex: 1 }}>{r.topic || r.id}</T>
                  <Badge label={r.cefr} />
                </View>
                <T v="small">
                  {r.practice ? 'Практика с разбором' : r.attempts === 0
                    ? isTaskType(r.type) && !TASK_TYPES[r.type].ready
                      ? 'модуль в разработке'
                      : 'не решалось'
                    : `попыток: ${r.attempts} · лучший результат ${Math.round((r.best ?? 0) * 100)}%`}
                </T>
                {lesson && <T v="small">{lesson.finished ? 'Занятие завершено' : `Продолжить с задания ${lesson.index + 1}`}
                  {completed > 0 ? ` · пройдено раз: ${completed}` : ''}</T>}
              </Card>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}
