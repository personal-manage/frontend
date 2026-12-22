import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { App } from './App';

test('앱이 첫 화면을 그린다', async () => {
  render(<App />);
  expect(await screen.findByRole('heading', { name: '매매 일지' })).toBeInTheDocument();
});
