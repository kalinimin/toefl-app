import { TextInput, View } from 'react-native';
import { Stack } from 'expo-router';
import type { PracticeContent, PracticeItem } from '../lib/practice';
import { blankQuestion, initialLesson, lessonKey, type Lesson } from '../lib/progress';
import { useProgress } from '../lib/progress-store';
import { TASK_TYPES, type TaskFile } from '../lib/types';
import { PracticeAudio } from './practice-audio';
import { Button, Card, Screen, T, useColors } from './ui';

export function PracticePlayer({ task, content }: { task: TaskFile; content: PracticeContent }) {
  const { store, lessons, ready, localError, status } = useProgress();
  const key = lessonKey(task.id, task.version);
  const lesson = lessons[key] ?? initialLesson;
  const { index, correct } = lesson;
  const update = (patch: Partial<Lesson>) => store.edit(key, lesson, patch);
  const item = content.items[index];
  const total = content.items.length;
  const objective = content.items.filter((q) => q.answer !== undefined).length;

  if (!ready) return <Screen><T>{localError || 'Загрузка прогресса…'}</T></Screen>;
  return <Screen key={index}>
    <Stack.Screen options={{ title: TASK_TYPES[task.type].title }} />
    <Card>
      <T v="small">{task.cefr} · {item ? `Задание ${index + 1} из ${total}` : 'Практика завершена'}</T>
      <T v="heading">{task.topic ?? task.id}</T>
      {item && <T v="muted">{content.instructions}</T>}
      <T v={localError ? 'danger' : 'small'}>{localError || status}</T>
    </Card>
    {item ? <>
      {content.passage && item.responseMode !== 'spoken' && <Card><T selectable>{content.passage}</T></Card>}
      <Question item={item} script={item.audio ?? content.audio} speaking={task.section === 'speaking' || item.responseMode === 'spoken'}
        lesson={lesson} update={update} last={index + 1 === total} onNext={(isCorrect) => {
          const score = correct + Number(isCorrect);
          const finished = index + 1 === total;
          update({ ...blankQuestion, index: index + 1, correct: score, finished,
            best: finished && objective ? Math.max(lesson.best, score / objective) : lesson.best });
        }} />
    </> : <Card>
      {objective > 0
        ? <T>Верных ответов с первой попытки: {correct} из {objective}.</T>
        : <T>Вы прошли самопроверку. Повторите занятие и примените одну из подсказок в новом ответе.</T>}
      {task.section === 'foundations' && <T>{correct < objective
        ? 'Вернитесь к вопросу, в котором ошиблись. Объясните правило своими словами и придумайте новый пример.'
        : 'На следующем занятии вспомните два выражения и используйте их в новом устном ответе.'}</T>}
      <Button title="Пройти ещё раз" onPress={() => update({ ...initialLesson, best: lesson.best, round: lesson.round + 1 })} />
    </Card>}
  </Screen>;
}

function Question({ item, script, speaking, last, lesson, update, onNext }: {
  item: PracticeItem;
  script?: string | string[];
  speaking: boolean;
  last: boolean;
  lesson: Lesson;
  update: (patch: Partial<Lesson>) => void;
  onNext: (correct: boolean) => void;
}) {
  const c = useColors();
  const { draft, order, revealed, firstCorrect, attempted } = lesson;
  const { options, pieces, answer } = item;
  const response = pieces ? order.map((i) => pieces[i]).join(' ') : draft.trim();
  const correct = answer !== undefined && response.toLowerCase() === answer.toLowerCase();
  const canCheck = pieces ? order.length === pieces.length : speaking || response.length > 0;
  function review() {
    update({ attempted: true, revealed: true, firstCorrect: attempted ? firstCorrect : correct });
  }

  return <>
    {script && <Card><PracticeAudio script={script} /></Card>}
    <Card>
      <T v="heading">{item.prompt}</T>
      {options ? options.map((option) =>
        <Button key={option} secondary={draft !== option} disabled={revealed}
          title={option} onPress={() => update({ draft: option })} />)
      : pieces ? <>
        <T>{response || 'Выберите первый фрагмент.'}</T>
        {!revealed && <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {pieces.map((piece, i) => <Button key={i} title={piece} secondary disabled={order.includes(i)}
              onPress={() => update({ order: [...order, i] })} />)}
          </View>
          <Button title="Убрать последний фрагмент" secondary disabled={!order.length}
            onPress={() => update({ order: order.slice(0, -1) })} />
        </>}
      </> : !speaking && <>
        <TextInput accessibilityLabel={answer ? 'Пропущенные буквы' : 'Ваш ответ на английском'}
          placeholder={answer ? 'Пропущенные буквы' : 'Ваш ответ на английском'}
          placeholderTextColor={c.muted} value={draft} editable={!revealed} onChangeText={draft => update({ draft })}
          multiline={!answer} autoCorrect={false} autoCapitalize={answer ? 'none' : 'sentences'}
          style={{ minHeight: answer ? 48 : 150, borderWidth: 1, borderColor: c.border,
            borderRadius: 8, padding: 12, color: c.text, fontSize: 16, textAlignVertical: 'top' }} />
        {!answer && <T v="small">Слов: {response ? response.split(/\s+/).length : 0}</T>}
      </>}
      {!revealed && <Button title={speaking ? 'Я ответил(а) вслух · сверить' : answer ? 'Проверить' : 'Сверить с образцом'}
        disabled={!canCheck} onPress={review} />}
    </Card>
    {revealed && <Card>
      {answer !== undefined ? <>
        <T v={correct ? 'ok' : 'danger'}>{correct ? 'Верно' : `Верный ответ: ${answer}`}</T>
        <T>{item.explanation}</T>
      </> : <>
        <T v="heading">Образец ответа</T>
        <T selectable>{item.model}</T>
        <T v="heading">Самопроверка</T>
        {item.checklist?.map((criterion) => <T key={criterion}>• {criterion}</T>)}
      </>}
      <Button secondary title={answer || speaking ? 'Попробовать ещё раз' : 'Отредактировать ответ'}
        onPress={() => {
          update(answer ? { order: [], draft: '', revealed: false } : { revealed: false });
        }} />
      <Button title={last ? 'Завершить занятие' : 'Дальше'} onPress={() => onNext(firstCorrect)} />
    </Card>}
  </>;
}
