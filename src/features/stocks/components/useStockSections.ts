import { useRef, useState } from 'react';
import type { JournalStock } from '../schema';

export interface StockHandle {
  /** 넣던 종목코드와 일시를 반영한다. 먼저 물을 것이 있으면 묻고 false를 돌려준다. */
  leave: () => boolean;
}

/** 폼과 종목 구역이 함께 쓰는 것. `received`는 수정할 때 받은 종목이다. */
export function useStockSections(received: JournalStock[] = []) {
  const sectionsRef = useRef(new Map<string, StockHandle>());
  const [saved, setSaved] = useState(received);
  return {
    saved,
    /** 폼을 연 뒤에 1년이 지난 종목을 적어 둔다. 뺐다가 다시 넣어도 봉과 선을 바꿀 수 없다. */
    expire: (stock: JournalStock) =>
      setSaved((all) => all.map((one) => (one === stock ? { ...one, chart_editable: false } : one))),
    attach: (id: string) => (section: StockHandle | null) => {
      if (section) sectionsRef.current.set(id, section);
      else sectionsRef.current.delete(id);
    },
    /** 저장하기 전에 부른다. Enter나 보조 기술로 누르면 입력란을 벗어나지 않은 채 저장된다. */
    leaveAll: () => [...sectionsRef.current.values()].every((section) => section.leave()),
  };
}
