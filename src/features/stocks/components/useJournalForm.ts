import { zodResolver } from '@hookform/resolvers/zod';
import type { UseMutationResult } from '@tanstack/react-query';
import { type SubmitEvent, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { type FieldError, type FieldErrors, useForm } from 'react-hook-form';
import { useBeforeUnload, useBlocker } from 'react-router';
import { z } from 'zod';
import { rejectedResponse } from '@/shared/api/http';
import {
  type Journal,
  type JournalFieldName,
  type JournalFormValues,
  type JournalStock,
  journalFieldNames,
  journalFormSchema,
  MAX_LINES,
  rejectionSchema,
} from '../schema';

/**
 * 저장하지 못한 이유. `unsure`는 응답을 받지 못해 저장됐는지 알 수 없는 것,
 * `changed`와 `missing`은 고치는 사이에 일지가 바뀌었거나 없어진 것이다.
 */
export type SaveFailure =
  | { kind: 'rejected'; messages: string[] }
  | { kind: 'unsure' | 'changed' | 'missing' };

export interface JournalFormOptions {
  defaultValues: JournalFormValues;
  save: UseMutationResult<Journal, Error, JournalFormValues>['mutate'];
  onSaved: (journal: Journal) => void;
  /** 저장된 일지를 고칠 때만 있다. */
  edit?: {
    /** 상세의 주소 */
    detail: string;
    /** 폼을 열 때 받은 종목 */
    stocks: JournalStock[];
    /** 입력을 버리고 최신 내용으로 폼을 새로 연다. */
    loadLatest: () => Promise<void>;
    /** 바꾼 것 없이 저장을 눌렀다. 보내면 작성일시만 바뀌므로 보내지 않는다. */
    onUnchanged: () => void;
  };
}

const validate = zodResolver(journalFormSchema);

export function useJournalForm({ defaultValues, save, onSaved, edit }: JournalFormOptions) {
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<SaveFailure>();
  const form = useForm<JournalFormValues>({
    defaultValues,
    shouldFocusError: false,
    resolver: async (values, context, options) => {
      // 일시를 지운 것이 입력란에 그려진 뒤에 글자를 읽는다.
      await new Promise((resolve) => setTimeout(resolve));
      return validate(withTypedTimes(values, formRef.current), context, options);
    },
  });
  const { isDirty } = form.formState;
  const guard = useLeaveGuard(isDirty);

  const onError = (error: Error) => {
    busyRef.current = false;
    const { fields, failure: reason } = readFailure(error, form.getValues('stocks'), Boolean(edit));
    // 입력란이 다시 열리고 오류가 그려진 뒤에 초점을 옮긴다.
    flushSync(() => {
      setSaving(false);
      setFailure(reason);
      for (const [name, message] of fields) form.setError(name, { type: 'server', message });
    });
    if (reason) alertRef.current?.focus();
    else if (fields[0]) form.setFocus(focusName(fields[0][0]));
  };
  const submit = (values: JournalFormValues) => {
    // 버튼은 다시 그린 뒤에야 막히므로, 이어서 누른 것을 여기서 거른다.
    if (busyRef.current) return;
    if (edit && !isDirty) return edit.onUnchanged();
    busyRef.current = true;
    setFailure(undefined);
    setSaving(true);
    // 나가기로 한 뒤에 저장이 끝나면 가던 곳으로 보낸다.
    save(values, { onSuccess: (journal) => guard.release() && onSaved(journal), onError });
  };
  const focusFirstError = (errors: FieldErrors<JournalFormValues>) => {
    setFailure(undefined);
    const [first] = invalidFields({ errors }, form.getValues('stocks').length);
    if (first) form.setFocus(focusName(first));
  };
  const onSubmit = (event: SubmitEvent) => void form.handleSubmit(submit, focusFirstError)(event);

  return { form, formRef, alertRef, saving, failure, guard, onSubmit };
}

/** 저장하지 않은 입력이 있으면 나가기 전에 묻는다. */
function useLeaveGuard(isDirty: boolean) {
  const leavingRef = useRef(false);
  const blocker = useBlocker(() => isDirty && !leavingRef.current);
  useBeforeUnload((event) => {
    if (isDirty && !leavingRef.current) event.preventDefault();
  });

  return {
    /** 저장이 끝나 더 묻지 않게 한다. 이미 나가는 중이면 false다. */
    release: () => {
      if (leavingRef.current) return false;
      leavingRef.current = true;
      return true;
    },
    dialog: (saving: boolean) => ({
      open: blocker.state === 'blocked',
      title: saving ? '저장하는 중입니다' : '저장하지 않고 나갈까요?',
      text: saving ? '나가도 저장될 수 있습니다.' : '입력한 내용이 지워집니다.',
      confirmText: '나가기',
      cancelText: '계속 작성',
      onConfirm: () => {
        leavingRef.current = true;
        blocker.proceed?.();
      },
      onCancel: () => blocker.reset?.(),
    }),
  };
}

/** 오류가 있는 입력란을 화면에 놓인 순서로. formState를 통째로 받는 이유는 `useFieldError`와 같다. */
export const invalidFields = (
  { errors }: { errors: FieldErrors<JournalFormValues> },
  stockCount: number,
) => {
  const find = (name: string) =>
    name
      .split('.')
      .reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], errors);
  const lineCounts = Array.from({ length: stockCount }, (_, index) =>
    find(`stocks.${index}.chart_lines`) ? MAX_LINES : 0,
  );
  // 선의 안쪽에만 오류가 있으면 바깥의 이름에는 문구가 없다.
  return journalFieldNames(lineCounts).filter(
    (name) => (find(name) as FieldError | undefined)?.message !== undefined,
  );
};

/** 선은 `chart_lines` 하나로 등록되어 있고, 그 초점이 목록을 펴고 틀린 입력란으로 간다. */
const focusName = (name: JournalFieldName) =>
  name.replace(/(\.chart_lines)\..*/, '$1') as JournalFieldName;

/** 덜 넣은 일시는 입력 부품이 알리지 않는다. 값이 비어 있으면 입력란의 글자를 검사한다. */
function withTypedTimes(values: JournalFormValues, form: HTMLFormElement | null) {
  const typed = new FormData(form ?? undefined);
  const read = (name: string) => z.string().catch('').parse(typed.get(name));
  return {
    ...values,
    stocks: values.stocks.map((stock, index) => ({
      ...stock,
      bought_at: stock.bought_at || read(`stocks.${index}.bought_at`),
      sold_at: stock.sold_at || read(`stocks.${index}.sold_at`),
    })),
  };
}

/** 저장 오류를 입력란에 보일 것과 폼 위에 알릴 것으로 나눈다. */
function readFailure(error: Error, stocks: JournalFormValues['stocks'], editing: boolean) {
  const response = rejectedResponse(error);
  if (!response) return { fields: [], failure: { kind: 'unsure' } as const };
  if (editing && response.status === 409) {
    return { fields: [], failure: { kind: 'changed' } as const };
  }
  if (editing && response.status === 404) {
    return { fields: [], failure: { kind: 'missing' } as const };
  }

  const sent = response.status === 400 ? rejectionSchema.parse(response.data).fields : {};
  // 1년이 지난 종목은 봉과 선을 보기만 해, 오류를 보일 자리가 없다.
  const hasPlace = (name: string) =>
    !stocks.some((stock, at) => !stock.chart_editable && name.startsWith(`stocks.${at}.chart_`));
  const lineCounts = stocks.map((stock) => stock.chart_lines.length);
  const names = journalFieldNames(lineCounts).filter(hasPlace);
  const fields = names.flatMap((name): [JournalFieldName, string][] =>
    sent[name] === undefined ? [] : [[name, sent[name]]],
  );
  const messages = Object.entries(sent)
    .filter(([name]) => !names.some((known) => known === name))
    .map(([, message]) => message);
  const onlyFields = fields.length > 0 && messages.length === 0;
  return { fields, failure: onlyFields ? undefined : ({ kind: 'rejected', messages } as const) };
}
