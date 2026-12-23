import { useReducer } from 'react';
import { flushSync } from 'react-dom';

/**
 * 날짜와 일시 입력란(`textField`)에 넘긴다. 고치는 도중에 채워진 칸이 모두 비워지는 것을 막는다.
 * 앞서 다시 그린 effect가 밀려 있으면, 입력란이 이번 글자를 처리한 뒤에 돌아 값을 지운다.
 * 글자를 처리하기 전에 화면을 한 번 맞춰 밀린 effect를 끝낸다.
 * https://github.com/mui/mui-x/issues/24197 이 고쳐진 버전으로 올리면 지워도 된다.
 */
export function useSettledInput() {
  const [, render] = useReducer((count: number) => count + 1, 0);
  const settle = () => flushSync(render);
  return { onKeyDownCapture: settle, onInputCapture: settle, onPasteCapture: settle };
}
