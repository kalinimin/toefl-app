import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { Button, T } from './ui';

export function PracticeAudio({ script }: { script: string | string[] }) {
  const [playing, setPlaying] = useState(false);
  const [showText, setShowText] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = useRef(0);
  const engine = useRef<typeof import('expo-speech') | null>(null);
  useEffect(() => () => {
    run.current++;
    void engine.current?.stop().catch(() => {});
  }, []);

  async function play() {
    const current = ++run.current;
    setFailed(false);
    if (playing) {
      setPlaying(false);
      await engine.current?.stop().catch(() => {});
      return;
    }
    setPlaying(true);
    function fail() {
      if (current !== run.current) return;
      setPlaying(false);
      setFailed(true);
    }
    try {
      if (Platform.OS === 'web' && !('speechSynthesis' in globalThis)) return fail();
      const speech = await import('expo-speech');
      if (current !== run.current) return;
      engine.current = speech;
      const turns = Array.isArray(script) ? script : [script];
      const phrases = turns.flatMap((turn, speaker) =>
        (turn.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [turn]).map((text) => ({ text: text.trim(), pitch: speaker % 2 ? 0.92 : 1.04 })),
      );
      function say(index: number) {
        if (current !== run.current) return;
        if (index === phrases.length) {
          setPlaying(false);
          return;
        }
        const { text, pitch } = phrases[index];
        speech.speak(text, {
          language: 'en-US', pitch, onDone: () => say(index + 1), onError: fail,
          onStopped: () => { if (current === run.current) setPlaying(false); },
        });
      }
      say(0);
    } catch {
      fail();
    }
  }

  return <>
    <Button title={playing ? 'Остановить' : 'Прослушать'} onPress={play} />
    {failed && <T v="danger">Озвучивание недоступно. Проверьте английский голос устройства или откройте текст.</T>}
    <Button secondary title={showText ? 'Скрыть текст записи' : 'Показать текст записи'} onPress={() => setShowText(!showText)} />
    {showText && <T selectable>{Array.isArray(script) ? script.join('\n\n') : script}</T>}
  </>;
}
