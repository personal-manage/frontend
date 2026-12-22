import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import indexHtml from '../../index.html?raw';
import { App } from './App';

test('앱이 첫 화면을 그린다', async () => {
  render(<App />);
  expect(await screen.findByRole('heading', { name: '통합 관리 프로그램' })).toBeInTheDocument();
});

test('다시 그려도 첫 화면을 유지한다', async () => {
  const { rerender } = render(<App />);
  rerender(<App />);
  expect(await screen.findByRole('heading', { name: '통합 관리 프로그램' })).toBeInTheDocument();
});

test('브라우저 탭에 앱 이름을 쓴다', () => {
  expect(indexHtml).toContain('<title>통합 관리 프로그램</title>');
});
