/** 왼쪽 항목 이름 칸과 오른쪽 내용. 좁은 화면에서는 이름이 위로 올라간다. */
export const railColumns = {
  display: { md: 'grid' },
  gridTemplateColumns: { md: '120px minmax(0, 1fr)', lg: '168px minmax(0, 1fr)' },
};

/** 통계, 거래 정보, 내 기록, 기록 정보가 함께 맞추는 일곱 칸. */
export const sevenColumns = [1.5, 1, 1.5, 1, 0.8, 0.8, 1]
  .map((ratio) => `minmax(0, ${ratio}fr)`)
  .join(' ');
