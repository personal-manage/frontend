import { type Control, useFormState } from 'react-hook-form';
import type { JournalFieldName, JournalFormValues } from '../schema';

/**
 * 입력란 하나의 오류. `formState.errors`를 꺼내 쓰면 안쪽만 바뀌고 객체는 그대로라
 * 컴파일러가 예전 결과를 다시 쓰므로, formState를 통째로 넘긴다.
 */
export function useFieldError(control: Control<JournalFormValues>, name: JournalFieldName) {
  const formState = useFormState({ control, name });
  return control.getFieldState(name, formState).error;
}
