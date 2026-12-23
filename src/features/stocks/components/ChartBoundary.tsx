import { Component, type ReactNode } from 'react';

interface ChartBoundaryProps {
  /** 그리지 못했을 때 보일 것. `retry`는 다시 그려 본다. */
  fallback: (retry: () => void) => ReactNode;
  children: ReactNode;
}

/** 차트를 그리다 난 오류가 상세 전체를 오류 화면으로 바꾸지 않게 한다. */
export class ChartBoundary extends Component<ChartBoundaryProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return this.props.fallback(() => this.setState({ failed: false }));
  }
}
