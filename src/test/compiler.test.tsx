import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

test('React Compiler가 다시 그려도 같은 객체를 유지한다', () => {
  const seen = new Set<object>();
  function Child({ value }: { value: object }) {
    seen.add(value);
    return null;
  }
  function Parent({ label }: { label: string }) {
    const value = { fixed: true };
    return (
      <section aria-label={label}>
        <Child value={value} />
      </section>
    );
  }
  const { rerender } = render(<Parent label="처음" />);
  rerender(<Parent label="다음" />);
  expect(screen.getByRole('region', { name: '다음' })).toBeInTheDocument();
  expect(seen.size).toBe(1);
});
